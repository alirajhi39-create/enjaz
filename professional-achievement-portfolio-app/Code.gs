/**
 * تخزين «ملف الإنجاز المهني» في Google Drive
 * 1) غيّر كلمة السر في السطر التالي (8 أحرف على الأقل)
 * 2) Deploy > New deployment > Web app
 *    Execute as: Me  |  Who has access: Anyone
 * لا ترفع هذا الملف إلى GitHub بعد كتابة كلمة السر.
 */
const SECRET = 'CHANGE-ME';

const FOLDER_NAME = 'ملف الإنجاز المهني';
const DATA_NAME = 'portfolio-data.json';

/* القراءة (للمدير): لا تحتاج كلمة سر ولا تسمح بأي تعديل */
function doGet(e) {
  try {
    if (e.parameter.action === 'file') return out_(readAttachment_(e.parameter.id));
    return out_({ ok: true, data: readData_() });
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  }
}

/* الكتابة (للمعلم فقط): تتطلب كلمة السر */
function doPost(e) {
  try {
    if (SECRET === 'CHANGE-ME' || SECRET.length < 8) {
      return out_({ ok: false, error: 'غيّر كلمة السر في السكربت (8 أحرف على الأقل) ثم انشر إصداراً جديداً' });
    }
    const body = JSON.parse(e.postData.contents);
    if (body.key !== SECRET) return out_({ ok: false, error: 'كلمة السر غير صحيحة' });

    if (body.action === 'check') return out_({ ok: true });
    if (body.action === 'upload') return out_(upload_(body));
    if (body.action === 'save') return out_(save_(body));
    return out_({ ok: false, error: 'طلب غير معروف' });
  } catch (err) {
    return out_({ ok: false, error: String(err.message || err) });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (err) {}
  }
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function dataFile_() {
  const it = folder_().getFilesByName(DATA_NAME);
  return it.hasNext() ? it.next() : null;
}

function readData_() {
  const f = dataFile_();
  return f ? JSON.parse(f.getBlob().getDataAsString('UTF-8')) : null;
}

/* أرقام المرفقات المذكورة في الملف */
function referenced_(data) {
  const ids = {};
  Object.keys((data && data.evidence) || {}).forEach(function (axis) {
    data.evidence[axis].forEach(function (ev) {
      if (ev.file && ev.file.driveId) ids[ev.file.driveId] = true;
    });
  });
  return ids;
}

/* لا يُعرض إلا مرفق مذكور في الملف، فلا يمكن قراءة أي ملف آخر في Drive */
function readAttachment_(id) {
  if (!referenced_(readData_())[id]) return { ok: false, error: 'المرفق غير موجود' };
  const blob = DriveApp.getFileById(id).getBlob();
  return { ok: true, type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function upload_(body) {
  if (!/^(image\/|application\/pdf$)/.test(body.type)) return { ok: false, error: 'نوع ملف غير مسموح' };
  const bytes = Utilities.base64Decode(body.data);
  if (bytes.length > 10 * 1024 * 1024) return { ok: false, error: 'المرفق أكبر من 10 ميجابايت' };
  const blob = Utilities.newBlob(bytes, body.type, 'att_' + body.name);
  return { ok: true, id: folder_().createFile(blob).getId() };
}

function save_(body) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const current = readData_();
    const rev = current ? current.rev : 0;
    /* يمنع جهازاً قديماً من الكتابة فوق نسخة أحدث */
    if (!body.force && body.baseRev !== rev) return { ok: false, conflict: true, rev: rev };

    const data = body.data;
    data.rev = rev + 1;
    data.exportedAt = new Date().toISOString();
    const text = JSON.stringify(data);
    const file = dataFile_();
    if (file) file.setContent(text);
    else folder_().createFile(DATA_NAME, text, 'application/json');

    cleanup_(data);
    return { ok: true, rev: data.rev };
  } finally {
    lock.releaseLock();
  }
}

/* ينقل المرفقات المحذوفة إلى سلة المهملات (يمكن استرجاعها) */
function cleanup_(data) {
  const keep = referenced_(data);
  const files = folder_().getFiles();
  const hourAgo = Date.now() - 3600000;
  while (files.hasNext()) {
    const f = files.next();
    if (f.getName().indexOf('att_') === 0 && !keep[f.getId()] && f.getDateCreated().getTime() < hourAgo) {
      f.setTrashed(true);
    }
  }
}
