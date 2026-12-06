// Supabase shared register configuration. Publishable key is intended for client use;
// all data access is restricted by Supabase Auth + Row Level Security.
const SUPABASE_URL="https://ylsafzdlvsovelamrdkb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_zho78WAMnuXUfOFp2SEZBg_PkeOz80n";
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
 auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}
});
const ROOMS=["Gemini 1","Gemini 2","Royal 1","Royal 2","VIP Room"];
const ENTRY_CODES=["60608","60001"];
let records=[];
let currentUser=null;
let channel=null;
let initialized=false;
const $=id=>document.getElementById(id);
const indiaParts=()=>Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).filter(p=>p.type!=="literal").map(p=>[p.type,p.value]));
const todayISO=()=>{const p=indiaParts();return `${p.year}-${p.month}-${p.day}`};
const indiaDateTime=(date,time)=>new Date(`${date}T${time||"11:00"}:00+05:30`);
const bookingStart=b=>indiaDateTime(b.checkin,b.checkin_time||"11:00").getTime();
const bookingEnd=b=>indiaDateTime(b.checkout,b.checkout_time||"11:00").getTime();
const displayTime=t=>(t||"11:00").slice(0,5);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=s=>s?new Date(s+"T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}):"";
function toast(msg){$("toast").textContent=msg;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",2600)}
function showLogin(){ $("loginPanel").classList.remove("hidden");$("appShell").classList.add("hidden");$("logoutBtn").classList.add("hidden"); }
function showApp(){ $("loginPanel").classList.add("hidden");$("appShell").classList.remove("hidden");$("logoutBtn").classList.remove("hidden"); }
async function login(e){
 e.preventDefault();const btn=$("loginSubmit");btn.disabled=true;$("loginError").textContent="Signing in…";
 const {error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
 btn.disabled=false;
 if(error){$("loginError").textContent="Login failed: "+error.message;return}
 $("loginPassword").value="";$("loginError").textContent="";
}
async function logout(){if(channel){await db.removeChannel(channel);channel=null}await db.auth.signOut();records=[];currentUser=null;showLogin();}
async function loadRecords(){
 const {data,error}=await db.from("guest_bookings").select("*").order("checkin",{ascending:true});
 if(error){toast("Could not load shared bookings: "+error.message);return}
 records=(data||[]).map(x=>({...x,rooms:Array.isArray(x.rooms)?x.rooms:[]}));
 renderAll();
}
async function startSession(session){
 if(!session){currentUser=null;if(channel){await db.removeChannel(channel);channel=null}showLogin();return}
 currentUser=session.user;showApp();
 await loadRecords();
 if(channel)await db.removeChannel(channel);
 channel=db.channel("guest-house-booking-changes")
  .on("postgres_changes",{event:"*",schema:"public",table:"guest_bookings"},()=>loadRecords())
  .subscribe();
}
async function init(){
 const now=new Date();const m=$("month"),y=$("year");
 ["January","February","March","April","May","June","July","August","September","October","November","December"].forEach((v,i)=>m.add(new Option(v,String(i))));
 m.value=String(now.getMonth());
 for(let n=now.getFullYear()-1;n<=now.getFullYear()+5;n++)y.add(new Option(n,n));
 y.value=String(now.getFullYear());
 m.onchange=renderCalendar;y.onchange=renderCalendar;
 document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
 $("clearCompleted").onclick=clearCompleted;
 $("downloadCompleted").onclick=downloadCompleted;
 $("loginForm").onsubmit=login;$("logoutBtn").onclick=logout;
 $("verifyEntry").onclick=verifyEntry;
 $("designation").onchange=()=>{const emp=$("designation").value==="Employee";$("employeeWrap").classList.toggle("hidden",!emp);$("employeeNumber").required=emp;if(!emp)$("employeeNumber").value=""};
 $("entryForm").onsubmit=saveEntry;
 $("cancelEntry").onclick=()=>{ $("entryForm").reset();$("entryForm").classList.add("hidden");$("entryLock").classList.remove("hidden");switchTab("main")};
 $("roomChoices").innerHTML=ROOMS.map(r=>`<label class="roomchoice"><input type="checkbox" name="rooms" value="${esc(r)}"><span>${esc(r)}</span></label>`).join("");
 $("cancelEdit").onclick=()=> $("editPanel").classList.add("hidden");
 $("cancelBooking").onclick=cancelBooking;
 $("forceCheckout").onclick=forceCheckout;
 $("editRoomChoices").innerHTML=ROOMS.map(r=>`<label class="roomchoice"><input type="checkbox" name="editRooms" value="${esc(r)}"><span>${esc(r)}</span></label>`).join("");
 $("editForm").onsubmit=saveEdit;
 const {data:{session},error}=await db.auth.getSession();
 if(error){$("loginError").textContent=error.message;showLogin()}else await startSession(session);
 db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>startSession(session),0)});
 initialized=true;
}
function switchTab(name){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));["main","entry","completed"].forEach(id=>$(id).classList.toggle("hidden",id!==name));if(name==="completed")renderCompleted();}
function verifyEntry(){if(ENTRY_CODES.includes($("entryPass").value)){ $("entryLock").classList.add("hidden");$("entryForm").classList.remove("hidden");$("entryPass").value="";}else toast("Incorrect passcode")}
async function saveEntry(e){
 e.preventDefault();const f=new FormData(e.target);const rooms=f.getAll("rooms");
 const b={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),guest_name:f.get("guest_name").trim(),occupants:Number(f.get("occupants")),designation:f.get("designation"),employee_number:f.get("employee_number")||"",rooms,checkin:f.get("checkin"),checkin_time:f.get("checkin_time")||"11:00",checkout:f.get("checkout"),checkout_time:f.get("checkout_time")||"11:00",status:"active",created_at:new Date().toISOString(),created_by:currentUser.id};
 if(!rooms.length){toast("Select at least one room");return}
 if(bookingEnd(b)<=bookingStart(b)){toast("Checkout must be later than check-in");return}
 const clashes=records.filter(x=>isOccupying(x)&&bookingStart(x)<bookingEnd(b)&&bookingEnd(x)>bookingStart(b)&&x.rooms.some(r=>rooms.includes(r)));
 if(clashes.length){toast("One or more selected rooms are already booked during these dates");return}
 const {error}=await db.from("guest_bookings").insert(b);
 if(error){toast("Booking not saved: "+error.message);return}
 try{await writeActivity(b.id,"created",{guest_name:b.guest_name,rooms:b.rooms,checkin:b.checkin,checkin_time:b.checkin_time,checkout:b.checkout,checkout_time:b.checkout_time})}catch(err){toast("Booking saved, but activity history could not be saved: "+err.message)}
 await loadRecords();e.target.reset();$("employeeWrap").classList.add("hidden");$("employeeNumber").required=false;$("entryForm").classList.add("hidden");$("entryLock").classList.remove("hidden");switchTab("main");toast("Booking saved to shared register");
}
function renderCalendar(){
 const month=Number($("month").value),year=Number($("year").value),count=new Date(year,month+1,0).getDate();
 const table=(start,end)=> {
  let html=`<div class="period-title">${start===1?"Days 1–15":"Days 16–end of month"}</div><div class="gridwrap"><table class="date-calendar"><thead><tr><th class="date-head">Date</th>${ROOMS.map(room=>`<th class="room-column">${esc(room)}</th>`).join("")}</tr></thead><tbody>`;
  for(let day=start;day<=Math.min(end,count);day++){
   const date=`${year}-${String(month+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
   const weekday=new Date(year,month,day).toLocaleDateString("en-IN",{weekday:"short"});
   html+=`<tr class="${date===todayISO()?"today-row":""}"><th class="date-label"><span class="date-number">${day}</span><span class="date-week">${weekday}</span></th>`;
   ROOMS.forEach(room=>{
    const booking=records.find(x=>occupiesRoomOnDate(x,room,date));
    const cls=booking?"booked":"vacant",title=booking?`Booked: ${booking.guest_name}`:"Vacant";
    html+=`<td><button type="button" class="roombox ${cls}" title="${esc(title)}" aria-label="${esc(date)} ${esc(room)} ${esc(title)}" data-date="${date}" data-room="${esc(room)}"></button></td>`;
   });html+="</tr>";
  }html+="</tbody></table></div>";return html;
 };
 $("calendar").innerHTML=table(1,15)+table(16,31);
 $("calendar").querySelectorAll(".roombox").forEach(el=>el.onclick=()=>roomInfo(el.dataset.date,el.dataset.room));
}
function roomInfo(date,room){
 const b=records.find(x=>occupiesRoomOnDate(x,room,date));
 if(!b){toast(room+" is vacant on "+fmt(date));return}
 const code=prompt(b.guest_name+" · "+room+" · "+fmt(b.checkin)+" "+displayTime(b.checkin_time)+" to "+fmt(b.checkout)+" "+displayTime(b.checkout_time)+"\nEnter edit passcode to change dates:");
 if(code===null)return;if(!ENTRY_CODES.includes(code)){toast("Incorrect passcode");return}
 $("editBookingId").value=b.id;$("editGuest").textContent=b.guest_name+" — "+b.rooms.join(", ");
 $("editCheckin").value=b.checkin;$("editCheckinTime").value=displayTime(b.checkin_time);$("editCheckout").value=b.checkout;$("editCheckoutTime").value=displayTime(b.checkout_time);
 document.querySelectorAll("#editRoomChoices input").forEach(c=>c.checked=b.rooms.includes(c.value));
 $("editPanel").classList.remove("hidden");loadActivityHistory(b.id);$("editPanel").scrollIntoView({behavior:"smooth",block:"center"});
}
function isOccupying(b){return b.status==="active" && !isNormallyCompleted(b)}
function checkoutDeadline(b){return indiaDateTime(b.checkout,b.checkout_time||"11:00")}
function isNormallyCompleted(b){return b.status==="active" && Date.now()>=checkoutDeadline(b).getTime()}
function occupiesRoomOnDate(b,room,date){
 if(b.status!=="active"||!b.rooms.includes(room)||b.checkin>date||date>b.checkout)return false;
 const now=Date.now();
 if(date===b.checkin&&date===todayISO()&&now<bookingStart(b))return false;
 if(date===b.checkout&&date===todayISO()&&now>=bookingEnd(b))return false;
 return true;
}
async function loadActivityHistory(bookingId){
 $("activityHistory").textContent="Loading history…";
 const {data,error}=await db.from("booking_activity").select("action,details,created_at").eq("booking_id",bookingId).order("created_at",{ascending:false});
 if(error){$("activityHistory").textContent="Could not load history: "+error.message;return}
 $("activityHistory").innerHTML=data&&data.length?data.map(x=>`<div class="card"><strong>${esc(x.action.replaceAll("_"," ").toUpperCase())}</strong><div class="meta">${new Date(x.created_at).toLocaleString("en-IN")}<br>${esc(JSON.stringify(x.details||{}))}</div></div>`).join(""):"No activity recorded yet.";
}
async function writeActivity(bookingId,action,details){
 const {error}=await db.from("booking_activity").insert({booking_id:bookingId,action,details,created_by:currentUser.id});
 if(error)throw error;
}
async function saveEdit(e){
 e.preventDefault();const b=records.find(x=>x.id===$("editBookingId").value&&x.status==="active");
 if(!b){toast("Booking not found or no longer active");return}
 const checkin=$("editCheckin").value,checkin_time=$("editCheckinTime").value||"11:00",checkout=$("editCheckout").value,checkout_time=$("editCheckoutTime").value||"11:00";
 const rooms=[...document.querySelectorAll("#editRoomChoices input:checked")].map(c=>c.value);
 if(!rooms.length){toast("Select at least one room");return}
 if(!checkin||!checkout||indiaDateTime(checkout,checkout_time)<=indiaDateTime(checkin,checkin_time)){toast("Checkout must be later than check-in");return}
 const proposed={checkin,checkin_time,checkout,checkout_time};
 const clashes=records.filter(x=>x.id!==b.id&&isOccupying(x)&&bookingStart(x)<bookingEnd(proposed)&&bookingEnd(x)>bookingStart(proposed)&&x.rooms.some(r=>rooms.includes(r)));
 if(clashes.length){toast("Date or room change conflicts with another booking");return}
 const changes={};
 if(checkin!==b.checkin)changes.checkin={from:b.checkin,to:checkin};
 if(checkin_time!==(b.checkin_time||"11:00"))changes.checkin_time={from:b.checkin_time||"11:00",to:checkin_time};
 if(checkout!==b.checkout)changes.checkout={from:b.checkout,to:checkout};
 if(checkout_time!==(b.checkout_time||"11:00"))changes.checkout_time={from:b.checkout_time||"11:00",to:checkout_time};
 if(JSON.stringify([...rooms].sort())!==JSON.stringify([...b.rooms].sort()))changes.rooms={from:b.rooms,to:rooms};
 if(!Object.keys(changes).length){toast("No changes to save");return}
 const {error}=await db.from("guest_bookings").update({rooms,checkin,checkin_time,checkout,checkout_time,updated_at:new Date().toISOString(),updated_by:currentUser.id}).eq("id",b.id);
 if(error){toast("Booking update failed: "+error.message);return}
 try{await writeActivity(b.id,"edited",changes)}catch(err){toast("Booking saved, but activity history could not be saved: "+err.message)}
 $("editPanel").classList.add("hidden");await loadRecords();toast("Booking changes saved for all devices");
}
async function cancelBooking(){
 const b=records.find(x=>x.id===$("editBookingId").value&&x.status==="active");if(!b)return;
 const code=prompt("Enter edit passcode to cancel this booking:");if(code===null)return;
 if(!ENTRY_CODES.includes(code)){toast("Incorrect passcode");return}
 const reason=prompt("Cancellation reason (optional):")||"No reason provided";
 if(!confirm("Cancel this booking and release its room(s)?"))return;
 const {error}=await db.from("guest_bookings").update({status:"cancelled",checkout_reason:reason,actual_checkout_at:new Date().toISOString(),updated_at:new Date().toISOString(),updated_by:currentUser.id}).eq("id",b.id);
 if(error){toast("Cancellation failed: "+error.message);return}
 try{await writeActivity(b.id,"cancelled",{reason,rooms:b.rooms})}catch(err){toast("Cancelled, but history save failed: "+err.message)}
 $("editPanel").classList.add("hidden");await loadRecords();toast("Booking cancelled and rooms released");
}
async function forceCheckout(){
 const b=records.find(x=>x.id===$("editBookingId").value&&x.status==="active");if(!b)return;
 const code=prompt("Enter edit passcode to force checkout:");if(code===null)return;
 if(!ENTRY_CODES.includes(code)){toast("Incorrect passcode");return}
 const reason=prompt("Reason for forced checkout:");if(reason===null||!reason.trim()){toast("Please enter a reason");return}
 if(!confirm("Force checkout now and release the room(s) immediately?"))return;
 const now=new Date(),localDate=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
 const {error}=await db.from("guest_bookings").update({status:"forced_checkout",checkout_reason:reason.trim(),actual_checkout_at:now.toISOString(),updated_at:now.toISOString(),updated_by:currentUser.id}).eq("id",b.id);
 if(error){toast("Forced checkout failed: "+error.message);return}
 try{await writeActivity(b.id,"forced_checkout",{reason:reason.trim(),rooms:b.rooms,actual_checkout_at:now.toISOString(),local_date:localDate})}catch(err){toast("Forced checkout saved, but history save failed: "+err.message)}
 $("editPanel").classList.add("hidden");await loadRecords();toast("Forced checkout recorded; rooms released now");
}
async function downloadCompleted(){
 const completed=records.filter(x=>x.status!=="active"||isNormallyCompleted(x)).sort((a,b)=>(b.actual_checkout_at||b.checkout).localeCompare(a.actual_checkout_at||a.checkout));
 if(!completed.length){toast("There are no completed bookings to download");return}
 const code=prompt("Enter passcode to download completed bookings:");
 if(code===null)return;
 if(code!=="0007"){toast("Incorrect passcode");return}
 const headers=["Guest Name","Occupants","Designation","Employee Number","Rooms","Check-in Date","Check-in Time","Planned Checkout Date","Check-out Time","Booking Status","Actual Checkout Time","Reason","Booking Created At"];
 const csvCell=value=>{const s=String(value??"");return '"'+s.replace(/"/g,'""')+'"'};
 const rows=completed.map(b=>[
  b.guest_name,Number(b.occupants)||1,b.designation,b.employee_number,(b.rooms||[]).join("; "),
  b.checkin,displayTime(b.checkin_time),b.checkout,displayTime(b.checkout_time),b.status==="cancelled"?"Cancelled":b.status==="forced_checkout"?"Forced checkout":"Completed",
  b.actual_checkout_at?new Date(b.actual_checkout_at).toLocaleString("en-IN"):"",b.checkout_reason||"",b.created_at?new Date(b.created_at).toLocaleString("en-IN"):""
 ]);
 const csv="\uFEFF"+[headers,...rows].map(row=>row.map(csvCell).join(",")).join("\r\n");
 const filename="Trivandrum_Guest_House_Completed_Bookings_"+todayISO()+".csv";
 try{
  const plugins=window.Capacitor?.Plugins;
  const fs=plugins?.Filesystem;
  if(fs?.writeFile){
   const base64=btoa(unescape(encodeURIComponent(csv)));
   const saved=await fs.writeFile({path:filename,data:base64,directory:"DOCUMENTS",recursive:true});
   const share=plugins?.Share;
   if(share?.share&&saved?.uri){
    try{await share.share({title:"Completed guest house bookings",text:"Completed booking export",url:saved.uri,dialogTitle:"Save completed bookings"});}
    catch(shareError){toast("CSV saved in Documents. Sharing was not opened.");return}
   }
   toast("CSV saved successfully in Documents");
   return;
  }
 }catch(err){
  console.error("Native CSV export failed",err);
  toast("Could not save CSV on this device: "+(err.message||err));
  return;
 }
 // Browser fallback for the web version.
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download=filename;document.body.appendChild(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
 toast(completed.length+" completed booking(s) exported");
}
function renderCompleted(){
 const completed=records.filter(x=>x.status!=="active"||isNormallyCompleted(x)).sort((a,b)=>(b.actual_checkout_at||b.checkout).localeCompare(a.actual_checkout_at||a.checkout));
 $("completedList").innerHTML=completed.length?completed.map(b=>`<div class="card"><strong>${esc(b.guest_name)}</strong><div class="meta">${esc(b.rooms.join(", "))} · ${Number(b.occupants)||1} occupant(s)<br>${esc(b.designation||"")} ${b.employee_number?"· Employee No. "+esc(b.employee_number):""}<br>Check-in: ${fmt(b.checkin)} ${displayTime(b.checkin_time)} · Planned checkout: ${fmt(b.checkout)} ${displayTime(b.checkout_time)}<br>Status: ${esc(b.status==="cancelled"?"Cancelled":b.status==="forced_checkout"?"Forced checkout":"Completed")}${b.checkout_reason?"<br>Reason: "+esc(b.checkout_reason):""}</div></div>`).join(""):'<div class="empty">No completed bookings.</div>';
 $("clearCompleted").disabled=!completed.length;
 $("downloadCompleted").disabled=!completed.length;
}
async function clearCompleted(){
 const completed=records.filter(x=>x.status!=="active"||isNormallyCompleted(x));
 if(!completed.length){toast("There are no completed bookings to clear");return}
 const code=prompt("Enter passcode to clear completed bookings:");
 if(code===null)return;
 if(code!=="0007"){toast("Incorrect passcode");return}
 if(!confirm("Permanently delete "+completed.length+" completed booking(s) from the shared register? This cannot be undone."))return;
 const ids=completed.map(x=>x.id);
 const {error}=await db.from("guest_bookings").delete().in("id",ids);
 if(error){toast("Could not clear completed bookings: "+error.message);return}
 await loadRecords();renderCompleted();toast("Completed bookings cleared from the shared register");
}
function renderAll(){renderCalendar();renderCompleted()}
document.addEventListener("DOMContentLoaded",init);
// Refresh the room register around booking check-in/check-out times, even without a database change.
setInterval(()=>{if(currentUser)renderAll()},30000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&currentUser)renderAll()});
