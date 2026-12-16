/**
 * Receives a passed test's screenshot and recording from the dashboard,
 * saves both to a Drive folder and puts the screenshot in the Doc.
 *
 * It only ever touches the folder and Doc in its own script properties, and
 * never deletes a Drive file. A test goes into the table cell whose text starts
 * with its name, e.g. "1.1 Credit Card, Desktop Chrome", on any tab.
 */

// Picture sizes in pixels, the unit Docs scripts use (4 pixels = 3 points).
const DESKTOP_WIDTH = { 'Desktop Chrome': 287, 'Desktop Safari': 287 };
const PHONE_WIDTH = 200;
const MAX_HEIGHT = 800;

/** Run once by hand: gives the script its permissions and makes a demo folder and Doc. */
function setup() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('DOC_ID')) {
    const folder = DriveApp.createFolder('Payments testing demo');
    const doc = DocumentApp.create('Payments testing demo');
    DriveApp.getFileById(doc.getId()).moveTo(folder);
    buildDemo(doc.getBody());
    doc.saveAndClose();
    props.setProperties({ FOLDER_ID: folder.getId(), DOC_ID: doc.getId() });
  }
  console.log('Doc: https://docs.google.com/document/d/' + props.getProperty('DOC_ID') + '/edit');
}

function buildDemo(body) {
  const ids = [];
  for (let s = 1; s <= 5; s++) for (let u = 1; u <= 3; u++) ids.push(s + '.' + u);
  ids.push('6.1', '6.2', '7.1', '7.2', '7.3', '8.1');
  ['Credit Card', 'PayPal', 'Afterpay'].forEach((method) => {
    body.appendParagraph(method).setHeading(DocumentApp.ParagraphHeading.HEADING1);
    body.appendTable(
      ids.map((id) => ['Desktop Chrome', 'Android Chrome'].map((device) => id + ' ' + method + ', ' + device)),
    );
  });
}

function doPost(e) {
  try {
    return reply(receive(JSON.parse(e.postData.contents)));
  } catch (err) {
    return reply({ ok: false, error: String((err && err.message) || err) });
  }
}

function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function receive(upload) {
  const props = PropertiesService.getScriptProperties();
  // UPLOAD_SECRET comes from config.js, which is not in the repository.
  if (!UPLOAD_SECRET || upload.secret !== UPLOAD_SECRET) return { ok: false, error: 'The upload secret is wrong.' };

  // One at a time: two edits of the same Doc would overwrite each other.
  const lock = LockService.getScriptLock();
  lock.waitLock(120000);
  try {
    const folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    const blob = (f) => Utilities.newBlob(Utilities.base64Decode(f.data), f.type, f.name);
    const image = blob(upload.screenshot);
    folder.createFile(image);
    const video = upload.video ? folder.createFile(blob(upload.video)) : null;

    const doc = DocumentApp.openById(props.getProperty('DOC_ID'));
    const cell = findCell(doc, upload.name);
    if (!cell) return { ok: false, error: 'Saved to Drive, but the Doc has no table cell named "' + upload.name + '".' };
    fillCell(cell, upload.name, image, video && video.getUrl());
    doc.saveAndClose();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function findCell(doc, name) {
  const search = (tabs) => {
    for (const tab of tabs) {
      for (const table of tab.asDocumentTab().getBody().getTables()) {
        for (let r = 0; r < table.getNumRows(); r++) {
          const row = table.getRow(r);
          for (let c = 0; c < row.getNumCells(); c++) {
            if (row.getCell(c).getText().split('\n')[0].trim() === name) return row.getCell(c);
          }
        }
      }
      const nested = search(tab.getChildTabs());
      if (nested) return nested;
    }
    return null;
  };
  return search(doc.getTabs());
}

function fillCell(cell, name, image, videoUrl) {
  cell.clear(); // leaves one empty paragraph
  cell.getChild(0).asParagraph().setText(name);
  const picture = cell.appendImage(image);
  const width = DESKTOP_WIDTH[name.split(', ')[1]] || PHONE_WIDTH;
  const scale = Math.min(width / picture.getWidth(), MAX_HEIGHT / picture.getHeight());
  const size = [picture.getWidth() * scale, picture.getHeight() * scale];
  picture.setWidth(Math.round(size[0])).setHeight(Math.round(size[1]));
  if (videoUrl) cell.appendParagraph('Screen recording').setLinkUrl(videoUrl);
}
