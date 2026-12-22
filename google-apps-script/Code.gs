/**
 * ============================================================================
 * Akshar Yoga Kendraa — Bharat Yoga Kranti (Online Scholarship)
 * Google Apps Script Backend: Google Sheet + Google Drive Storage
 * ============================================================================
 *
 * Features:
 *   1. Auto-generates atomic sequential Unique IDs:
 *      AYK-BYK-OS2007-00001, AYK-BYK-OS2007-00002, ...
 *   2. Stores applicant details in Google Sheet tab "BYK Online Applications"
 *   3. Creates a dedicated Google Drive folder per applicant:
 *      "<Unique ID> - <Applicant Name>" inside "BYK Online Applications - Documents"
 *   4. Uploads 3 compressed question videos, Income Certificate, and
 *      unmasked Aadhaar Front & Back into that folder and links them in the Sheet
 *   5. Serves live registration count via doGet() for the website's top ribbon
 *
 * Privacy / Security:
 *   Files stay PRIVATE to the Drive owner / authorized Workspace editors by default
 *   (Aadhaar and Income Certificate are sensitive personal documents).
 */

var CONFIG = {
  // Optional: set explicit Spreadsheet ID if deploying as a standalone script.
  // Leave '' if this script is bound to your Google Sheet (Extensions -> Apps Script).
  SPREADSHEET_ID: '',

  SHEET_NAME: 'BYK Online Applications',

  // Optional: set explicit parent Google Drive folder ID.
  // Leave '' to auto-create "BYK Online Applications - Documents" in My Drive.
  ROOT_DRIVE_FOLDER_ID: '',
  ROOT_DRIVE_FOLDER_NAME: 'BYK Online Applications - Documents',

  ID_PREFIX: 'AYK-BYK-OS2007-',
  ID_PAD_LENGTH: 5,
  BASE_DISPLAY_COUNT: 100,

  // Keep Aadhaar & Income Certificates private by default ('PRIVATE' or 'ANYONE_WITH_LINK')
  DRIVE_SHARING_MODE: 'PRIVATE',

  // Per-file upload cap (25 MB)
  MAX_FILE_BYTES: 25 * 1024 * 1024,
};

var HEADERS = [
  'Unique ID',
  'Submitted At (IST)',
  'Full Name',
  'WhatsApp Number',
  'Age',
  'Email',
  'City',
  'State',
  'Preferred Batch',
  'Preferred Time Slot',
  'Video 1 - Why Join BYK',
  'Video 2 - Motivation to Learn & Teach',
  'Video 3 - Discipline & Completion',
  'Income Certificate',
  'Aadhaar Front (Unmasked)',
  'Aadhaar Back (Unmasked)',
  'Applicant Drive Folder',
  'Declarations Accepted',
  'UTM Source',
  'UTM Medium',
  'UTM Campaign',
  'Page URL',
  'Status',
];

var FILE_COLUMN_MAP = {
  videoQ1: 11, // K
  videoQ2: 12, // L
  videoQ3: 13, // M
  incomeCertificate: 14, // N
  aadhaarFront: 15, // O
  aadhaarBack: 16, // P
};

/**
 * Run this once manually from the Apps Script editor to verify permissions
 * and initialize the Sheet headers + Drive folder.
 */
function initializeSheet() {
  var sheet = getOrCreateSheet_();
  var folder = getOrCreateRootFolder_();
  Logger.log('Initialized Sheet: ' + sheet.getName());
  Logger.log('Root Drive Folder: ' + folder.getName() + ' (' + folder.getId() + ')');
}

function getSpreadsheet_() {
  if (CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

function getOrCreateSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#183627');
    headerRange.setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
  return sheet;
}

function getOrCreateRootFolder_() {
  if (CONFIG.ROOT_DRIVE_FOLDER_ID) {
    return DriveApp.getFolderById(CONFIG.ROOT_DRIVE_FOLDER_ID);
  }
  var props = PropertiesService.getScriptProperties();
  var cachedId = props.getProperty('ROOT_DRIVE_FOLDER_ID');
  if (cachedId) {
    try {
      return DriveApp.getFolderById(cachedId);
    } catch (_err) {
      // Folder may have been deleted/moved; re-create below
    }
  }
  var existing = DriveApp.getFoldersByName(CONFIG.ROOT_DRIVE_FOLDER_NAME);
  var folder = existing.hasNext()
    ? existing.next()
    : DriveApp.createFolder(CONFIG.ROOT_DRIVE_FOLDER_NAME);
  props.setProperty('ROOT_DRIVE_FOLDER_ID', folder.getId());
  return folder;
}

function formatUniqueId_(seq) {
  var numStr = String(seq);
  while (numStr.length < CONFIG.ID_PAD_LENGTH) {
    numStr = '0' + numStr;
  }
  return CONFIG.ID_PREFIX + numStr;
}

function getIstTimestamp_() {
  return Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd-MM-yyyy HH:mm:ss') + ' IST';
}

function safeCellText_(val) {
  var str = String(val === null || val === undefined ? '' : val).trim();
  // Prevent spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function sanitizeFilePart_(str) {
  return String(str || 'Applicant')
    .replace(/[^a-zA-Z0-9_\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 48) || 'Applicant';
}

function guessExtension_(fileName, mimeType) {
  var name = String(fileName || '');
  var dotIdx = name.lastIndexOf('.');
  if (dotIdx > -1 && dotIdx < name.length - 1) {
    var ext = name.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (ext && ext.length <= 5) return ext;
  }
  var mime = String(mimeType || '').toLowerCase();
  if (mime.indexOf('webm') !== -1) return 'webm';
  if (mime.indexOf('mp4') !== -1) return 'mp4';
  if (mime.indexOf('quicktime') !== -1) return 'mov';
  if (mime.indexOf('pdf') !== -1) return 'pdf';
  if (mime.indexOf('png') !== -1) return 'png';
  if (mime.indexOf('webp') !== -1) return 'webp';
  return 'jpg';
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * GET endpoint: returns live registration count for the website top ribbon.
 */
function doGet(_e) {
  try {
    var sheet = getOrCreateSheet_();
    var rowCount = Math.max(0, sheet.getLastRow() - 1);
    var props = PropertiesService.getScriptProperties();
    var lastSeq = parseInt(props.getProperty('LAST_SEQUENCE_NUMBER') || '0', 10) || 0;
    var count = Math.max(rowCount, 0);
    return jsonResponse_({
      ok: true,
      count: count,
      displayCount: CONFIG.BASE_DISPLAY_COUNT + count,
      lastSequence: lastSeq,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

/**
 * POST endpoint: supports 3 actions sent sequentially by the frontend:
 *   - create_application
 *   - upload_file
 *   - finalize_application
 */
function doPost(e) {
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);
    var action = String(payload.action || '').trim();

    if (action === 'create_application') {
      return handleCreateApplication_(payload);
    }
    if (action === 'upload_file') {
      return handleUploadFile_(payload);
    }
    if (action === 'finalize_application') {
      return handleFinalizeApplication_(payload);
    }

    return jsonResponse_({ ok: false, error: 'Unsupported action: ' + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : 'Server error while saving application.',
    });
  }
}

function handleCreateApplication_(payload) {
  var fullName = String(payload.fullName || '').trim();
  var whatsapp = String(payload.whatsapp || '').replace(/\D/g, '');
  var age = parseInt(String(payload.age || ''), 10);
  var email = String(payload.email || '').trim();
  var city = String(payload.city || '').trim();
  var state = String(payload.state || '').trim();
  var preferredBatch = String(payload.preferredBatch || '').trim();
  var timeSlot = String(payload.timeSlot || '').trim();

  if (!fullName) return jsonResponse_({ ok: false, error: 'Full name is required.' });
  if (!/^\d{10}$/.test(whatsapp)) {
    return jsonResponse_({ ok: false, error: 'WhatsApp number must be exactly 10 digits.' });
  }
  if (!age || age < 10 || age > 100) {
    return jsonResponse_({ ok: false, error: 'Please enter a valid age (10 to 100).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse_({ ok: false, error: 'Please enter a valid email address.' });
  }
  if (!city) return jsonResponse_({ ok: false, error: 'City is required.' });
  if (!state) return jsonResponse_({ ok: false, error: 'State is required.' });

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    var sheet = getOrCreateSheet_();
    var props = PropertiesService.getScriptProperties();

    var currentSeq = parseInt(props.getProperty('LAST_SEQUENCE_NUMBER') || '0', 10) || 0;
    var existingRows = Math.max(0, sheet.getLastRow() - 1);
    var nextSeq = Math.max(currentSeq, existingRows) + 1;

    var applicationId = formatUniqueId_(nextSeq);
    var rootFolder = getOrCreateRootFolder_();
    var applicantFolder = rootFolder.createFolder(
      applicationId + ' - ' + sanitizeFilePart_(fullName)
    );
    if (CONFIG.DRIVE_SHARING_MODE === 'ANYONE_WITH_LINK') {
      applicantFolder.setSharing(
        DriveApp.Access.ANYONE_WITH_LINK,
        DriveApp.Permission.VIEW
      );
    }

    var rowData = [
      applicationId,
      getIstTimestamp_(),
      safeCellText_(fullName),
      "'" + whatsapp,
      age,
      safeCellText_(email),
      safeCellText_(city),
      safeCellText_(state),
      safeCellText_(preferredBatch),
      safeCellText_(timeSlot),
      '', // Video 1
      '', // Video 2
      '', // Video 3
      '', // Income Certificate
      '', // Aadhaar Front
      '', // Aadhaar Back
      applicantFolder.getUrl(),
      payload.declarationsAccepted ? 'Yes' : 'No',
      safeCellText_(payload.utm_source || ''),
      safeCellText_(payload.utm_medium || ''),
      safeCellText_(payload.utm_campaign || ''),
      safeCellText_(payload.pageUrl || ''),
      'Uploading Documents',
    ];

    sheet.appendRow(rowData);
    var rowIndex = sheet.getLastRow();
    props.setProperty('LAST_SEQUENCE_NUMBER', String(nextSeq));

    return jsonResponse_({
      ok: true,
      applicationId: applicationId,
      sequenceNumber: nextSeq,
      rowIndex: rowIndex,
      folderId: applicantFolder.getId(),
      folderUrl: applicantFolder.getUrl(),
    });
  } finally {
    lock.releaseLock();
  }
}

function handleUploadFile_(payload) {
  var applicationId = String(payload.applicationId || '').trim();
  var rowIndex = parseInt(String(payload.rowIndex || ''), 10);
  var folderId = String(payload.folderId || '').trim();
  var fileType = String(payload.fileType || '').trim();
  var fileName = String(payload.fileName || '').trim();
  var mimeType = String(payload.mimeType || 'application/octet-stream').trim();
  var base64Data = String(payload.base64Data || '').trim();

  var colIndex = FILE_COLUMN_MAP[fileType];
  if (!colIndex) {
    return jsonResponse_({ ok: false, error: 'Invalid fileType: ' + fileType });
  }
  if (!applicationId || !rowIndex || rowIndex < 2 || !folderId) {
    return jsonResponse_({ ok: false, error: 'Missing application reference metadata.' });
  }
  if (!base64Data) {
    return jsonResponse_({ ok: false, error: 'Empty file upload.' });
  }

  // Strip optional data URL prefix
  var commaIdx = base64Data.indexOf(',');
  if (commaIdx !== -1) {
    base64Data = base64Data.slice(commaIdx + 1);
  }

  var bytes = Utilities.base64Decode(base64Data);
  if (bytes.length > CONFIG.MAX_FILE_BYTES) {
    return jsonResponse_({
      ok: false,
      error: 'File exceeds the 25 MB limit. Please upload a shorter/smaller file.',
    });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_();
    var existingId = String(sheet.getRange(rowIndex, 1).getValue() || '').trim();
    if (existingId !== applicationId) {
      return jsonResponse_({
        ok: false,
        error: 'Application row mismatch. Please try submitting again.',
      });
    }

    var ext = guessExtension_(fileName, mimeType);
    var savedName = applicationId + '_' + fileType + '.' + ext;
    var blob = Utilities.newBlob(bytes, mimeType, savedName);

    var folder = DriveApp.getFolderById(folderId);
    var file = folder.createFile(blob);
    if (CONFIG.DRIVE_SHARING_MODE === 'ANYONE_WITH_LINK') {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }

    var fileUrl = file.getUrl();
    sheet.getRange(rowIndex, colIndex).setValue(fileUrl);

    return jsonResponse_({
      ok: true,
      fileType: fileType,
      fileId: file.getId(),
      fileName: savedName,
      fileUrl: fileUrl,
      bytes: bytes.length,
    });
  } finally {
    lock.releaseLock();
  }
}

function handleFinalizeApplication_(payload) {
  var applicationId = String(payload.applicationId || '').trim();
  var rowIndex = parseInt(String(payload.rowIndex || ''), 10);
  if (!applicationId || !rowIndex || rowIndex < 2) {
    return jsonResponse_({ ok: false, error: 'Missing application reference metadata.' });
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var sheet = getOrCreateSheet_();
    var existingId = String(sheet.getRange(rowIndex, 1).getValue() || '').trim();
    if (existingId !== applicationId) {
      return jsonResponse_({ ok: false, error: 'Application row mismatch.' });
    }
    sheet.getRange(rowIndex, HEADERS.length).setValue('Complete');
    return jsonResponse_({
      ok: true,
      applicationId: applicationId,
      status: 'Complete',
    });
  } finally {
    lock.releaseLock();
  }
}
