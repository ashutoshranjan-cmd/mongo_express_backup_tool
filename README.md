# Mongo Express Bulk Collection Downloader (Chrome Extension)

An ultra-convenient, 100% read-only browser extension for **Mongo Express** that adds a **single-click button** to export and download **all collections** automatically.

No more clicking 100+ collection export buttons one by one and risking missed backups!

---

## 🌟 Key Features

- **⚡ 1-Click Complete Database Export:** Automatically detects all collections in the current database view and downloads them in one go.
- **📦 Single ZIP Archive (Recommended):** Compresses all collection `.json` files into a single, clean `.zip` archive (`<db>_mongodb_all_collections_<timestamp>.zip`), preventing 100+ separate browser download dialogs and throttling.
- **📂 Individual Files in Folder:** Automatically creates a dedicated subfolder named `backup_<database>_<YYYY-MM-DD_HH-mm-ss>/` directly inside your Downloads directory, and saves each collection's `.json` file neatly inside that folder.
- **📋 Choice of Export Format:**
  - **JSON Array `[JSON]`** (Default): Standard JSON array (`[{...}, {...}]`)
  - **Standard NDJSON**: Newline-delimited JSON document stream
- **🔒 Strictly Read-Only & Credential-Protected:**
  - Employs **only HTTP `GET` requests** to Mongo Express collection export endpoints.
  - Never performs any write, update, delete, or drop actions.
  - Automatically validates user credentials: only works if the user has authenticated access to Mongo Express. If credentials are missing or expired (HTTP 401/403), it halts immediately and alerts the user.
- **🎨 Native UI Integration:**
  - Injects a **"Download All"** button directly beside the `Collections` header inside Mongo Express.
  - Adds a floating quick-export pill in the lower corner of the page.
  - Includes a browser extension toolbar popup showing database status and collection counts.
- **📊 Real-Time Progress Bar & Log:** Shows live export progress, percentage, current collection name, and total download size.

---

## 🚀 How to Install in Your Browser

This extension works in **Google Chrome**, **Brave**, **Microsoft Edge**, **Opera**, and any Chromium-based browser.

### Step 1: Open the Extensions Page
In your browser address bar, navigate to:
```
chrome://extensions
```
*(In Edge: `edge://extensions`, in Brave: `brave://extensions`)*

### Step 2: Enable Developer Mode
In the top-right corner of the Extensions page, switch the toggle for **"Developer mode"** to **ON**.

### Step 3: Load Unpacked Extension
1. Click the **"Load unpacked"** button in the top-left toolbar.
2. Select this folder:
   ```
   /home/ashutosh/Documents/download all
   ```
3. The extension **"Mongo Express - Bulk Collection Downloader"** will appear in your installed extensions list.

---

## 📖 How to Use

1. Log into your **Mongo Express** instance in your browser with your credentials (e.g. `http://localhost:8082/db/test/`).
2. You will see:
   - A green button **`Download All (118)`** right next to the **Collections** heading.
   - A floating **`Export All Collections`** badge in the bottom-right corner.
   - The green database icon in your browser's extension toolbar.
3. Click any of the buttons to open the export dialog.
4. Select your preferred options:
   - **Format:** JSON Array or NDJSON
   - **Package:** Single ZIP Archive (Recommended) or Individual Files
5. Click **"Start Export"**.
6. The extension will fetch every collection and save the complete backup to your Downloads folder!

---

## 🛡️ Security & Privacy Notice

- **Authentication:** The extension relies solely on your authenticated browser session (`credentials: 'include'`). If you are not logged in with valid credentials, the export will not proceed.
- **Data Safety:** The extension does not alter, touch, or transmit any database records anywhere except saving the backup file to your local computer.
- **Zero Server Changes:** The Mongo Express server and Docker container remain completely untouched and unmodified.
# mongo_express_backup_tool
