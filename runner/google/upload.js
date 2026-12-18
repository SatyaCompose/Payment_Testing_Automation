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
  // UPLOAD_SECRET and TARGET_* come from config.js, which is not in the repository.
  if (!UPLOAD_SECRET || upload.secret !== UPLOAD_SECRET) return { ok: false, error: 'The upload secret is wrong.' };

  // One at a time: two edits of the same Doc would overwrite each other.
  const lock = LockService.getScriptLock();
  lock.waitLock(120000);
  try {
    const folder = DriveApp.getFolderById(TARGET_FOLDER_ID || props.getProperty('FOLDER_ID'));
    const blob = (f) => Utilities.newBlob(Utilities.base64Decode(f.data), f.type, f.name);
    const image = blob(upload.screenshot);
    folder.createFile(image);
    const video = upload.video ? folder.createFile(blob(upload.video)) : null;

    const doc = DocumentApp.openById(TARGET_DOC_ID || props.getProperty('DOC_ID'));
    const named = findCell(doc, upload.name);
    const cell = named || findRegressionCell(doc, upload.name);
    if (!cell) return { ok: false, error: 'Saved to Drive, but the Doc has no table cell for "' + upload.name + '".' };
    fillCell(cell, named ? upload.name : '', image, video && video.getUrl());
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

/**
 * The client's regression Doc: one tab per payment method; under each test case
 * 1.1–5.3, in order, a "Desktop Screenshot" table then a "Mobile Screenshot"
 * table. Its headings have typos (two "3.1"s), so tables are found by position.
 * The picture goes in the table's first cell.
 */
function findRegressionCell(doc, name) {
  const m = /^(\d)\.(\d) (.+), (.+)$/.exec(name);
  if (!m || +m[1] < 1 || +m[1] > 5 || +m[2] < 1 || +m[2] > 3) return null;
  const key = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
  const tab = doc.getTabs().find((t) => key(t.getTitle()) === key(m[3]));
  if (!tab) return null;
  const index = ((+m[1] - 1) * 3 + (+m[2] - 1)) * 2 + (/desktop/i.test(m[4]) ? 0 : 1);
  // getTables() also lists tables nested inside cells, so keep only the body's own.
  const tables = tab.asDocumentTab().getBody().getTables()
    .filter((t) => t.getParent().getType() === DocumentApp.ElementType.BODY_SECTION);
  const table = tables[index];
  if (!table) return null;
  const cell = table.getCell(0, 0);
  // Logged-in desktop tables hold small "Order Confirmation SS" / "MC SS" / sandbox tables: use the first one's empty row.
  for (let i = 0; i < cell.getNumChildren(); i++) {
    const child = cell.getChild(i);
    if (child.getType() === DocumentApp.ElementType.TABLE && /^Order Confirmation/i.test(child.asTable().getCell(0, 0).getText().trim())) {
      return child.asTable().getCell(1, 0);
    }
  }
  return cell;
}

function fillCell(cell, name, image, videoUrl) {
  cell.clear(); // leaves one empty paragraph
  const first = cell.getChild(0).asParagraph();
  const picture = name ? (first.setText(name), cell.appendImage(image)) : first.appendInlineImage(image);
  const width = DESKTOP_WIDTH[name.split(', ')[1]] || PHONE_WIDTH;
  const scale = Math.min(width / picture.getWidth(), MAX_HEIGHT / picture.getHeight());
  const size = [picture.getWidth() * scale, picture.getHeight() * scale];
  picture.setWidth(Math.round(size[0])).setHeight(Math.round(size[1]));
  if (videoUrl) cell.appendParagraph('Screen recording').setLinkUrl(videoUrl);
}
