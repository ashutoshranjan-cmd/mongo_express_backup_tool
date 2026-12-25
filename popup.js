/**
 * Popup Script
 */

document.addEventListener('DOMContentLoaded', async () => {
  const stateDetected = document.getElementById('state-detected');
  const stateNotDetected = document.getElementById('state-not-detected');
  const detectedDb = document.getElementById('detected-db');
  const detectedCount = document.getElementById('detected-count');
  const btnOpenExporter = document.getElementById('btn-open-exporter');

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab || !activeTab.id) {
      showNotDetected();
      return;
    }

    // Ping content script
    chrome.tabs.sendMessage(activeTab.id, { action: 'get_status' }, (response) => {
      if (chrome.runtime.lastError || !response || !response.isMongoExpress) {
        showNotDetected();
      } else {
        showDetected(response, activeTab.id);
      }
    });
  } catch (err) {
    showNotDetected();
  }

  function showDetected(info, tabId) {
    stateNotDetected.style.display = 'none';
    stateDetected.style.display = 'block';
    detectedDb.textContent = info.dbName || 'database';
    detectedCount.textContent = info.collectionsCount || 0;

    btnOpenExporter.onclick = () => {
      chrome.tabs.sendMessage(tabId, { action: 'trigger_export_modal' }, () => {
        window.close(); // Close extension popup to focus on in-page modal
      });
    };
  }

  function showNotDetected() {
    stateDetected.style.display = 'none';
    stateNotDetected.style.display = 'block';
  }
});
