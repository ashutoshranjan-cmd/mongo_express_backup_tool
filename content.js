/**
 * Mongo Express Bulk Collection Downloader
 * Content Script (Injected on Mongo Express Database pages)
 * Strictly Read-Only: Only exports data via HTTP GET requests.
 */

(function () {
  'use strict';

  console.log('[Mongo Express Exporter] Content script loaded on:', window.location.href);

  // Prevent multiple injections
  if (window.__MONGO_EXPRESS_EXPORTER_INJECTED__) {
    return;
  }
  window.__MONGO_EXPRESS_EXPORTER_INJECTED__ = true;

  let currentExportAbort = false;

  // 1. Detect and parse database and collections from page
  function detectMongoExpress() {
    const exportLinks = document.querySelectorAll('a[href*="/export/"], a[href*="/expArr/"]');
    if (exportLinks.length === 0) {
      return null;
    }

    // Extract database name from URL or title
    let dbName = 'database';
    const urlMatch = window.location.pathname.match(/\/db\/([^/?#]+)/);
    if (urlMatch) {
      dbName = decodeURIComponent(urlMatch[1]);
    } else {
      const titleMatch = document.title.match(/^([^\s-]+)/);
      if (titleMatch) dbName = titleMatch[1];
    }

    const collections = [];
    const seen = new Set();

    exportLinks.forEach((link) => {
      const href = link.getAttribute('href') || '';
      const match = href.match(/\/db\/([^/]+)\/(export|expArr)\/([^/?#]+)/);
      if (match) {
        const db = decodeURIComponent(match[1]);
        const type = match[2];
        const rawCol = match[3];
        const colName = decodeURIComponent(rawCol);

        if (!seen.has(colName)) {
          seen.add(colName);
          const baseDbUrl = href.substring(0, href.indexOf('/' + type + '/'));
          collections.push({
            name: colName,
            encodedName: rawCol,
            dbName: db,
            ndjsonUrl: `${baseDbUrl}/export/${rawCol}`,
            jsonArrayUrl: `${baseDbUrl}/expArr/${rawCol}`
          });
        }
      }
    });

    if (collections.length === 0) return null;

    return {
      dbName,
      collections
    };
  }

  // 2. Inject UI Buttons into Mongo Express Page
  function injectUI(info) {
    if (document.getElementById('med-injected-toolbar')) return;

    // Look for target header element
    // Compatible with Bootstrap 3 (.panel-heading, h4) and Bootstrap 5 (.card-header, h4)
    const candidates = [
      document.querySelector('.panel-heading h4'),
      document.querySelector('.card-header h4'),
      document.querySelector('.panel-heading'),
      document.querySelector('.card-header'),
      document.querySelector('h4'),
      document.querySelector('#pageTitle'),
      document.querySelector('table')
    ];

    let headerElem = null;
    for (const c of candidates) {
      if (c && c.textContent && c.textContent.toLowerCase().includes('collection')) {
        headerElem = c;
        break;
      }
    }
    // Fallback if no element specifically contains 'collection'
    if (!headerElem) {
      headerElem = document.querySelector('.panel-heading') ||
                   document.querySelector('.card-header') ||
                   document.querySelector('#pageTitle') ||
                   document.querySelector('table');
    }

    // Create toolbar container
    const toolbar = document.createElement('div');
    toolbar.id = 'med-injected-toolbar';
    toolbar.className = 'med-btn-container';

    const btnExportAll = document.createElement('button');
    btnExportAll.type = 'button';
    btnExportAll.className = 'med-btn-primary';
    btnExportAll.innerHTML = `
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
      </svg>
      <span>Download All (${info.collections.length})</span>
    `;

    btnExportAll.addEventListener('click', (e) => {
      e.preventDefault();
      openExportModal(info);
    });

    toolbar.appendChild(btnExportAll);

    if (headerElem) {
      if (headerElem.tagName === 'TABLE') {
        headerElem.parentNode.insertBefore(toolbar, headerElem);
      } else if (headerElem.parentNode) {
        if (headerElem.parentNode.style) {
          headerElem.parentNode.style.display = 'inline-flex';
          headerElem.parentNode.style.alignItems = 'center';
        }
        headerElem.insertAdjacentElement('afterend', toolbar);
      }
    }

    // Also inject a sleek floating action pill at bottom-right
    if (!document.getElementById('med-floating-pill')) {
      const pill = document.createElement('div');
      pill.id = 'med-floating-pill';
      pill.className = 'med-floating-pill';
      pill.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        <span>Export All Collections</span>
        <span class="med-badge">${info.collections.length}</span>
      `;
      pill.addEventListener('click', (e) => {
        e.preventDefault();
        openExportModal(info);
      });
      document.body.appendChild(pill);
    }
  }

  // 3. Export Modal Dialog & Progress Display
  function openExportModal(info) {
    let existingModal = document.getElementById('med-export-modal');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.id = 'med-export-modal';
    overlay.className = 'med-modal-overlay';

    overlay.innerHTML = `
      <div class="med-modal">
        <div class="med-modal-header">
          <h3 class="med-modal-title">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#13aa52" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
            </svg>
            <span>Export Collections - Database: <strong>${escapeHtml(info.dbName)}</strong></span>
          </h3>
          <button type="button" class="med-close-btn" id="med-btn-close">&times;</button>
        </div>

        <div class="med-modal-body">
          <div id="med-options-view">
            <p style="margin: 0 0 14px 0; color: #475569; font-size: 13.5px;">
              Found <strong>${info.collections.length} collections</strong> in this database. Click start to export and download all of them automatically.
            </p>

            <div class="med-setting-row">
              <label class="med-setting-label">Export Format:</label>
              <div class="med-radio-group">
                <label class="med-radio-card active" id="med-opt-format-array">
                  <input type="radio" name="med_format" value="array" checked>
                  <span class="title">📋 JSON Array [JSON]</span>
                  <span class="desc">Standard JSON Array format: <code>[{...}, {...}]</code></span>
                </label>
                <label class="med-radio-card" id="med-opt-format-ndjson">
                  <input type="radio" name="med_format" value="ndjson">
                  <span class="title">📄 Standard NDJSON</span>
                  <span class="desc">Line-delimited JSON stream</span>
                </label>
              </div>
            </div>

            <div class="med-setting-row">
              <label class="med-setting-label">Download Package:</label>
              <div class="med-radio-group">
                <label class="med-radio-card active" id="med-opt-mode-zip">
                  <input type="radio" name="med_mode" value="zip" checked>
                  <span class="title">📦 Single ZIP Archive (Recommended)</span>
                  <span class="desc">All collections compressed into one clean <code>.zip</code> file</span>
                </label>
                <label class="med-radio-card" id="med-opt-mode-individual">
                  <input type="radio" name="med_mode" value="individual">
                  <span class="title">📂 Individual Files in Folder</span>
                  <span class="desc">Creates a folder <code>backup_&lt;db&gt;_&lt;date_time&gt;/</code> with all <code>.json</code> files</span>
                </label>
              </div>
            </div>

            <div class="med-security-banner">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              <span><strong>Read-Only & Secure:</strong> Only executes read-only exports. Requires valid Mongo Express credentials.</span>
            </div>
          </div>

          <!-- Progress Section -->
          <div class="med-progress-container" id="med-progress-box">
            <div class="med-progress-info">
              <span id="med-progress-status">Preparing export...</span>
              <span id="med-progress-percent">0%</span>
            </div>
            <div class="med-progress-track">
              <div class="med-progress-fill" id="med-progress-bar"></div>
            </div>
            <div class="med-status-log" id="med-status-log"></div>
          </div>
        </div>

        <div class="med-modal-footer">
          <div class="med-auth-badge">
            <span>Auth: Browser Session</span>
          </div>
          <div class="med-actions">
            <button type="button" class="med-btn-cancel" id="med-btn-cancel">Cancel</button>
            <button type="button" class="med-btn-start" id="med-btn-start">
              <span>Start Export</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Wire up radio cards
    const formatCards = overlay.querySelectorAll('input[name="med_format"]');
    formatCards.forEach((input) => {
      input.addEventListener('change', () => {
        overlay.querySelectorAll('.med-radio-card input[name="med_format"]').forEach((inp) => {
          inp.closest('.med-radio-card').classList.toggle('active', inp.checked);
        });
      });
    });

    const modeCards = overlay.querySelectorAll('input[name="med_mode"]');
    modeCards.forEach((input) => {
      input.addEventListener('change', () => {
        overlay.querySelectorAll('.med-radio-card input[name="med_mode"]').forEach((inp) => {
          inp.closest('.med-radio-card').classList.toggle('active', inp.checked);
        });
      });
    });

    // Wire close and cancel
    const btnClose = overlay.querySelector('#med-btn-close');
    const btnCancel = overlay.querySelector('#med-btn-cancel');
    const closeModal = () => {
      currentExportAbort = true;
      overlay.remove();
    };
    btnClose.addEventListener('click', closeModal);
    btnCancel.addEventListener('click', closeModal);

    // Wire start button
    const btnStart = overlay.querySelector('#med-btn-start');
    btnStart.addEventListener('click', () => {
      const selectedFormat = overlay.querySelector('input[name="med_format"]:checked').value;
      const selectedMode = overlay.querySelector('input[name="med_mode"]:checked').value;
      startExportProcess(info, selectedFormat, selectedMode, overlay);
    });
  }

  // 4. Core Export Execution Logic (Strictly Read-Only GET)
  async function startExportProcess(info, format, mode, modalOverlay) {
    currentExportAbort = false;
    const btnStart = modalOverlay.querySelector('#med-btn-start');
    const btnCancel = modalOverlay.querySelector('#med-btn-cancel');
    const optionsView = modalOverlay.querySelector('#med-options-view');
    const progressBox = modalOverlay.querySelector('#med-progress-box');
    const progressBar = modalOverlay.querySelector('#med-progress-bar');
    const progressStatus = modalOverlay.querySelector('#med-progress-status');
    const progressPercent = modalOverlay.querySelector('#med-progress-percent');
    const statusLog = modalOverlay.querySelector('#med-status-log');

    btnStart.disabled = true;
    optionsView.style.display = 'none';
    progressBox.style.display = 'block';
    statusLog.style.display = 'block';
    statusLog.innerHTML = '';

    function log(message, type = 'normal') {
      const line = document.createElement('div');
      if (type === 'current') line.className = 'current';
      if (type === 'success') line.className = 'success';
      if (type === 'error') line.className = 'error';
      line.textContent = message;
      statusLog.appendChild(line);
      statusLog.scrollTop = statusLog.scrollHeight;
    }

    const total = info.collections.length;
    log(`Authenticating and initializing export for database "${info.dbName}"...`);

    // STEP A: Preflight authentication check
    // We check credentials against the first collection export endpoint
    const firstUrl = format === 'array' ? info.collections[0].jsonArrayUrl : info.collections[0].ndjsonUrl;
    try {
      progressStatus.textContent = 'Verifying credentials...';
      const checkResp = await fetch(firstUrl, {
        method: 'GET',
        credentials: 'include'
      });

      if (checkResp.status === 401 || checkResp.status === 403) {
        log('❌ Authentication Error: 401/403 Unauthorized. Valid Mongo Express credentials are required.', 'error');
        progressStatus.textContent = 'Authentication Failed';
        progressStatus.style.color = '#ef4444';
        alert('Authentication Error:\nValid Mongo Express credentials are required to export collections.\nPlease log in to Mongo Express first.');
        btnCancel.textContent = 'Close';
        return;
      }
    } catch (err) {
      log(`⚠️ Network / connection error: ${err.message}`, 'error');
      progressStatus.textContent = 'Connection Error';
      btnCancel.textContent = 'Close';
      return;
    }

    function getFormattedTimestamp() {
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const yyyy = now.getFullYear();
      const mm = pad(now.getMonth() + 1);
      const dd = pad(now.getDate());
      const hh = pad(now.getHours());
      const min = pad(now.getMinutes());
      const ss = pad(now.getSeconds());
      return `${yyyy}-${mm}-${dd}_${hh}-${min}-${ss}`;
    }

    const currentTimestamp = getFormattedTimestamp();
    const backupFolderName = `backup_${info.dbName}_${currentTimestamp}`;

    log(`✅ Credentials verified! Ready to export ${total} collections.`);

    let zip = null;
    if (mode === 'zip') {
      if (typeof JSZip === 'undefined' && window.JSZip) {
        zip = new window.JSZip();
      } else if (typeof JSZip !== 'undefined') {
        zip = new JSZip();
      } else {
        log('⚠️ JSZip library not ready, falling back to individual file downloads...', 'error');
        mode = 'individual';
      }
    } else {
      log(`📁 Target folder: "${backupFolderName}/" inside Downloads`, 'current');
    }

    let successCount = 0;
    let failCount = 0;
    let totalBytes = 0;

    for (let i = 0; i < total; i++) {
      if (currentExportAbort) {
        log('🛑 Export cancelled by user.', 'error');
        progressStatus.textContent = 'Cancelled';
        btnCancel.textContent = 'Close';
        return;
      }

      const col = info.collections[i];
      const targetUrl = format === 'array' ? col.jsonArrayUrl : col.ndjsonUrl;
      const pct = Math.round(((i) / total) * 100);
      progressBar.style.width = `${pct}%`;
      progressPercent.textContent = `${pct}%`;
      progressStatus.textContent = `Exporting [${i + 1}/${total}]: ${col.name}`;
      log(`[${i + 1}/${total}] Fetching ${col.name}...`, 'current');

      try {
        const resp = await fetch(targetUrl, {
          method: 'GET',
          credentials: 'include',
          headers: { 'Accept': 'application/json, text/plain, */*' }
        });

        if (resp.status === 401 || resp.status === 403) {
          throw new Error('Authentication lost during export. Mongo Express session expired.');
        }

        if (!resp.ok) {
          throw new Error(`Server returned HTTP ${resp.status} ${resp.statusText}`);
        }

        const dataText = await resp.text();
        totalBytes += dataText.length;
        const sizeKb = (dataText.length / 1024).toFixed(1);

        if (mode === 'zip' && zip) {
          zip.file(`${col.name}.json`, dataText);
          log(`  ✓ ${col.name}.json (${sizeKb} KB) added to ZIP`, 'success');
        } else {
          // Download directly into the timestamped backup folder
          await downloadFileToFolder(backupFolderName, `${col.name}.json`, dataText, 'application/json');
          log(`  ✓ ${backupFolderName}/${col.name}.json (${sizeKb} KB) saved`, 'success');
          // Short delay between individual downloads to avoid browser throttling
          await new Promise((r) => setTimeout(r, 120));
        }

        successCount++;
      } catch (colErr) {
        failCount++;
        log(`  ✗ Failed to export ${col.name}: ${colErr.message}`, 'error');
      }
    }

    progressBar.style.width = '100%';
    progressPercent.textContent = '100%';

    if (mode === 'zip' && zip) {
      progressStatus.textContent = 'Compressing ZIP archive...';
      log('Compressing all collections into ZIP archive...');

      const zipBlob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      });

      const zipFileName = `${backupFolderName}.zip`;

      downloadBlob(zipBlob, zipFileName, 'application/zip');
      log(`✅ Saved ZIP archive: ${zipFileName} (${(zipBlob.size / (1024 * 1024)).toFixed(2)} MB)`, 'success');
    } else {
      log(`✅ All ${successCount} collections saved into folder: "${backupFolderName}/"`, 'success');
    }

    progressStatus.textContent = `Completed! ${successCount}/${total} collections exported.`;
    progressStatus.style.color = '#10b981';
    btnCancel.textContent = 'Close';
    btnStart.style.display = 'none';

    // Notify background script of completion
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          action: 'update_badge',
          text: '✓',
          color: '#10b981'
        });
      }
    } catch (e) {
      // Ignore if disconnected
    }
  }

  // 5. Helpers to trigger file downloads
  async function downloadFileToFolder(folder, filename, content, mimeType) {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      return new Promise((resolve) => {
        chrome.runtime.sendMessage({
          action: 'download_item',
          folder: folder,
          filename: filename,
          content: content,
          mimeType: mimeType
        }, (res) => {
          if (chrome.runtime.lastError || (res && res.error)) {
            // Fallback to direct anchor download if message fails
            downloadBlob(content, `${folder}_${filename}`, mimeType);
          }
          resolve();
        });
      });
    } else {
      downloadBlob(content, `${folder}_${filename}`, mimeType);
    }
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // 6. Listen for messages from popup (if in extension environment)
  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      const info = detectMongoExpress();
      if (request.action === 'get_status') {
        if (!info) {
          sendResponse({ isMongoExpress: false });
        } else {
          sendResponse({
            isMongoExpress: true,
            dbName: info.dbName,
            collectionsCount: info.collections.length,
            collections: info.collections.map((c) => c.name)
          });
        }
        return false;
      }

      if (request.action === 'trigger_export_modal') {
        if (info) {
          openExportModal(info);
          sendResponse({ success: true });
        } else {
          sendResponse({ success: false, error: 'Not on a Mongo Express database page' });
        }
        return false;
      }
    });
  }

  // 7. Initial check & injection
  function init() {
    try {
      const info = detectMongoExpress();
      if (info) {
        injectUI(info);
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          try {
            chrome.runtime.sendMessage({
              action: 'update_badge',
              text: String(info.collections.length),
              color: '#13aa52'
            });
          } catch (e) {}
        }
      }
    } catch (err) {
      console.error('[Mongo Express Exporter] Init error:', err);
    }
  }

  // Run on load and observe DOM changes (in case Mongo Express loads asynchronously)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Watch for dynamic page updates
  try {
    const observer = new MutationObserver(() => {
      const info = detectMongoExpress();
      if (info && !document.getElementById('med-injected-toolbar')) {
        injectUI(info);
      }
    });
    const targetNode = document.body || document.documentElement;
    if (targetNode) {
      observer.observe(targetNode, {
        childList: true,
        subtree: true
      });
    }
  } catch (err) {
    console.error('[Mongo Express Exporter] Observer error:', err);
  }
})();
