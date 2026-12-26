<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ملف إنجازي</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#eef3f1;color:#1b2a27;font-family:Tahoma,"Segoe UI",Arial,sans-serif;line-height:1.7}
header{background:linear-gradient(135deg,#083f34,#0f5d4b);color:#fff;text-align:center;padding:28px 12px;border-bottom:6px solid #c9a44c}
header h1{margin:0}
main{max-width:900px;margin:auto;padding:16px}
.box,details{background:#fff;border:1px solid #d8e2dd;border-radius:14px;padding:16px;margin-bottom:14px}
summary{cursor:pointer;font-weight:bold;color:#0f5d4b;font-size:17px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
label{font-size:13px;font-weight:bold}
input,textarea{width:100%;padding:9px;margin:3px 0 8px;border:1px solid #cbd8d2;border-radius:8px;font:inherit}
button,.btn{background:#0f5d4b;color:#fff;border:0;border-radius:8px;padding:9px 16px;margin:4px;cursor:pointer;font:inherit;display:inline-block}
.del{background:#a83a3a;padding:3px 12px}
.item{border:1px solid #d8e2dd;border-right:5px solid #c9a44c;border-radius:10px;padding:10px;margin-top:10px;break-inside:avoid;overflow-wrap:anywhere}
.item img{max-width:100%;max-height:320px;display:block;margin:8px auto}
.note{white-space:pre-wrap}
#cover{display:none}
@media print{
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{background:#fff}
  header,.noprint{display:none!important}
  #cover{display:flex;flex-direction:column;justify-content:center;align-items:center;height:250mm;border:6px double #c9a44c;text-align:center;break-after:page;font-size:20px}
  details{border:0;padding:0}
  summary{list-style:none}
}
</style>
</head>
<body>
<header><h1>ملف الإنجاز المهني</h1><div>للمعلم</div></header>
<main>
<div id="cover"></div>

<div class="box noprint">
  <h2>بيانات المعلم</h2>
  <div class="grid" id="info"></div>
  <button onclick="printFile()">طباعة / حفظ PDF</button>
  <button onclick="backup()">تنزيل نسخة احتياطية</button>
  <label class="btn">استعادة نسخة<input type="file" accept=".json" hidden onchange="restore(this)"></label>
  <div id="status"></div>
</div>

<div id="axes"></div>
</main>

<script>
const fields={name:"اسم المعلم",school:"المدرسة",major:"التخصص",dept:"إدارة التعليم",classes:"الفصول التي تدرّسها",year:"العام الدراسي"};
const axes=["أداء الواجبات الوظيفية","التفاعل مع المجتمع المهني","التفاعل مع أولياء الأمور","التنويع في استراتيجيات التدريس","تحسين نتائج المتعلمين","إعداد وتنفيذ خطة التعلم","توظيف تقنيات ووسائل التعلم المناسبة","تهيئة بيئة تعليمية","الإدارة الصفية","تحليل نتائج المتعلمين وتشخيص مستوياتهم","تنوع أساليب التقويم"];
const types=["image/jpeg","image/png","image/webp","image/gif","application/pdf"];
let data={info:{},items:axes.map(()=>[])}, db, urls=[];
const $=id=>document.getElementById(id);
const esc=s=>String(s||"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const safeLink=u=>/^https?:\/\//i.test(u||"")?u:"";

function save(){
  const tx=db.transaction("s","readwrite");
  tx.objectStore("s").put(data,"main");
  tx.oncomplete=()=>$("status").textContent="✓ تم الحفظ";
  tx.onerror=tx.onabort=()=>alert("تعذر الحفظ، قد تكون مساحة المتصفح ممتلئة.");
}

function drawInfo(){
  $("info").innerHTML=Object.entries(fields).map(([k,t])=>
    `<label>${t}<input value="${esc(data.info[k])}" oninput="data.info['${k}']=this.value;save()"></label>`).join("");
}

function drawAxes(){
  const open=[...document.querySelectorAll("details")].map(d=>d.open);
  urls.forEach(URL.revokeObjectURL); urls=[];
  $("axes").innerHTML=axes.map((a,i)=>`
  <details ${open[i]?"open":""}>
    <summary>${i+1}. ${a} (${data.items[i].length})</summary>
    ${data.items[i].map((x,j)=>{
      let file="";
      if(x.file){
        const u=URL.createObjectURL(x.file); urls.push(u);
        file=x.file.type.startsWith("image/")?`<img src="${u}" alt="">`
          :`<div>📄 <a href="${u}" target="_blank">${esc(x.fileName)}</a></div>`;
      }
      const link=safeLink(x.link);
      return `<div class="item"><b>${esc(x.title)}</b><div class="note">${esc(x.note)}</div>${file}
        ${link?`<div>🔗 <a href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a></div>`:""}
        <button class="del noprint" onclick="removeItem(${i},${j})">حذف</button></div>`;
    }).join("")}
    <form class="noprint" onsubmit="addItem(event,${i})">
      <h4>إضافة شاهد</h4>
      <input name="title" placeholder="عنوان الشاهد" required>
      <textarea name="note" placeholder="الوصف والأثر"></textarea>
      <input name="link" type="url" placeholder="رابط (اختياري) https://">
      <label>صورة أو PDF (اختياري)<input name="file" type="file" accept="${types.join(",")}"></label>
      <button>إضافة الشاهد</button>
    </form>
  </details>`).join("");
}

function addItem(e,i){
  e.preventDefault();
  const f=e.target.elements, file=f.file.files[0];
  if(file&&(!types.includes(file.type)||file.size>10e6))
    return alert("اختر صورة أو PDF بحجم أقل من 10 ميجابايت.");
  data.items[i].push({title:f.title.value,note:f.note.value,link:f.link.value,file:file||null,fileName:file?file.name:""});
  save(); drawAxes();
}

function removeItem(i,j){
  if(confirm("حذف الشاهد؟")){data.items[i].splice(j,1);save();drawAxes();}
}

function printFile(){ window.print(); }
let wasOpen=[];
window.onbeforeprint=()=>{
  $("cover").innerHTML="<h1>ملف الإنجاز المهني</h1>"+Object.entries(fields)
    .map(([k,t])=>`<p><b>${t}:</b> ${esc(data.info[k])}</p>`).join("");
  wasOpen=[...document.querySelectorAll("details")].map(d=>d.open);
  document.querySelectorAll("details").forEach(d=>d.open=true);
};
window.onafterprint=()=>document.querySelectorAll("details").forEach((d,i)=>d.open=wasOpen[i]);

const toText=blob=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(blob);});

async function backup(){
  const copy={info:data.info,items:[]};
  for(const list of data.items){
    const out=[];
    for(const x of list) out.push({...x,file:x.file?await toText(x.file):null});
    copy.items.push(out);
  }
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(copy)],{type:"application/json"}));
  a.download="نسخة-ملف-الإنجاز.json";
  a.click();
}

async function restore(input){
  if(!input.files[0]||!confirm("ستحل النسخة محل البيانات الحالية. متابعة؟")) return;
  try{
    const copy=JSON.parse(await input.files[0].text());
    for(const list of copy.items) for(const x of list){
      if(x.file){
        const blob=await (await fetch(x.file)).blob();
        x.file=types.includes(blob.type)?blob:null;
      }
    }
    data={info:copy.info||{},items:axes.map((a,i)=>copy.items[i]||[])};
    save(); drawInfo(); drawAxes();
  }catch(e){alert("ملف النسخة غير صالح.");}
  input.value="";
}

const req=indexedDB.open("teacherPortfolio",1);
req.onupgradeneeded=()=>req.result.createObjectStore("s");
req.onerror=()=>alert("المتصفح لا يسمح بالحفظ. لا تستخدم التصفح الخفي.");
req.onsuccess=()=>{
  db=req.result;
  const get=db.transaction("s").objectStore("s").get("main");
  get.onsuccess=()=>{if(get.result)data=get.result;drawInfo();drawAxes();};
};
</script>
</body>
</html>