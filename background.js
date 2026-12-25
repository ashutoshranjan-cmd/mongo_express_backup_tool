/**
 * Mongo Express Bulk Collection Downloader
 * Background Service Worker (Manifest V3)
 */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'download_item') {
    handleDownloadItem(message, sendResponse);
    return true; // Keep message channel open for async response
  }

  if (message.action === 'download_file') {
    handleDownload(message.url, message.filename, sendResponse);
    return true;
  }

  if (message.action === 'download_data_url') {
    chrome.downloads.download({
      url: message.dataUrl,
      filename: message.filename,
      saveAs: message.saveAs || false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, downloadId });
      }
    });
    return true;
  }

  if (message.action === 'update_badge') {
    if (message.text !== undefined) {
      chrome.action.setBadgeText({ text: message.text, tabId: sender.tab ? sender.tab.id : undefined });
    }
    if (message.color) {
      chrome.action.setBadgeBackgroundColor({ color: message.color, tabId: sender.tab ? sender.tab.id : undefined });
    }
    sendResponse({ success: true });
    return false;
  }
});

function handleDownloadItem(item, sendResponse) {
  try {
    let url = item.url;
    if (!url && item.content !== undefined) {
      const mime = item.mimeType || 'application/json';
      url = 'data:' + mime + ';charset=utf-8,' + encodeURIComponent(item.content);
    }

    const fullFilename = item.folder ? `${item.folder}/${item.filename}` : item.filename;

    chrome.downloads.download({
      url: url,
      filename: fullFilename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, downloadId, filename: fullFilename });
      }
    });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}

function handleDownload(url, filename, sendResponse) {
  try {
    chrome.downloads.download({
      url: url,
      filename: filename,
      saveAs: false
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, downloadId });
      }
    });
  } catch (err) {
    sendResponse({ success: false, error: err.message });
  }
}
