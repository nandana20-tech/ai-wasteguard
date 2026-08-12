/* ---------------- DATA ---------------- */
const wards = ['Ward 1','Ward 1','Ward 2','Ward 2','Ward 3','Ward 3','Ward 4','Ward 4','Ward 5','Ward 5'];
const coords = [
  [28.6139,77.2090],[28.6155,77.2050],[28.6100,77.2130],[28.6180,77.2010],
  [28.6070,77.2160],[28.6200,77.2200],[28.6050,77.2000],[28.6220,77.2120],
  [28.6090,77.2070],[28.6160,77.2150]
];
let bins = [
  {id:'BIN-001', ward:wards[0], fill:35, coord:coords[0]},
  {id:'BIN-002', ward:wards[1], fill:62, coord:coords[1]},
  {id:'BIN-003', ward:wards[2], fill:78, coord:coords[2]},
  {id:'BIN-004', ward:wards[3], fill:94, coord:coords[3]},
  {id:'BIN-005', ward:wards[4], fill:51, coord:coords[4]},
  {id:'BIN-006', ward:wards[5], fill:88, coord:coords[5]},
  {id:'BIN-007', ward:wards[6], fill:96, coord:coords[6]},
  {id:'BIN-008', ward:wards[7], fill:42, coord:coords[7]},
  {id:'BIN-009', ward:wards[8], fill:73, coord:coords[8]},
  {id:'BIN-010', ward:wards[9], fill:27, coord:coords[9]},
];
bins.forEach((b,i)=>{ b.lastCollection = (i%3+2)+'h ago'; b.rate = (1.2 + (i%5)*0.6); });

let trucks = [
  {id:'TRUCK-01', status:'AVAILABLE', capacity:35, route:null},
  {id:'TRUCK-02', status:'AVAILABLE', capacity:65, route:null},
  {id:'TRUCK-03', status:'AVAILABLE', capacity:20, route:null},
];

let alerts = [
  {level:'critical', title:'CRITICAL', text:'BIN-007 has reached 96%.', time:'2 min ago'},
  {level:'warning', title:'PREDICTION', text:'BIN-006 may overflow within 4 hours.', time:'5 min ago'},
  {level:'info', title:'COLLECTION', text:'Truck-02 assigned to Bin-004.', time:'10 min ago'},
];

let activeBinId = null;

/* ---------------- STATUS LOGIC ---------------- */
function statusOf(fill){
  if(fill>=90) return 'critical';
  if(fill>=70) return 'warning';
  return 'normal';
}
function statusLabel(s){ return {normal:'🟢 NORMAL',warning:'🟡 WARNING',critical:'🔴 CRITICAL'}[s]; }
function predictHours(fill, rate){
  if(fill>=100) return 0;
  return Math.max(0, ((100-fill)/rate)).toFixed(1);
}
function projection(fill, rate){
  const pts=[];
  [0,2,4,6].forEach(h=>{
    pts.push({h, pct: Math.min(100, Math.round(fill + rate*h))});
  });
  return pts;
}
function priorityScore(b){
  const hrs = predictHours(b.fill,b.rate);
  return b.fill*2 - hrs; // higher fill + sooner overflow = higher priority
}

/* ---------------- RENDER: NAV ---------------- */
document.querySelectorAll('.nav-item').forEach(el=>{
  el.addEventListener('click', ()=>{
    document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
    el.classList.add('active');
    document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
    document.getElementById('page-'+el.dataset.page).classList.add('active');
    document.getElementById('pageTitle').textContent = el.textContent.trim();
    document.getElementById('sidebar').classList.remove('open');
    if(el.dataset.page==='map'){ setTimeout(()=>{ if(leafletMap) leafletMap.invalidateSize(); },80); }
  });
});

/* ---------------- GAUGE SVG ---------------- */
function gaugeSVG(pct, status){
  const colorMap={normal:'#3ECF6E',warning:'#F2B84B',critical:'#FF5C5C'};
  const c = colorMap[status];
  const r=27, circ=2*Math.PI*r, offset = circ - (pct/100)*circ;
  return `<svg width="64" height="64"><circle cx="32" cy="32" r="${r}" stroke="#1F3A31" stroke-width="7" fill="none"/>
  <circle cx="32" cy="32" r="${r}" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"/></svg>`;
}

/* ---------------- RENDER ALL ---------------- */
function renderAll(){
  renderStats();
  renderBinGrid();
  renderPredictions();
  renderDashboardLists();
  renderTrucks();
  renderAlerts();
  renderWardScore();
  renderAnalytics();
  if(document.getElementById('page-map').classList.contains('active')) refreshMapMarkers();
}

function renderStats(){
  const n = bins.filter(b=>statusOf(b.fill)==='normal').length;
  const w = bins.filter(b=>statusOf(b.fill)==='warning').length;
  const c = bins.filter(b=>statusOf(b.fill)==='critical').length;
  document.getElementById('statTotal').textContent = bins.length;
  document.getElementById('statNormal').textContent = n;
  document.getElementById('statWarning').textContent = w;
  document.getElementById('statCritical').textContent = c;
  document.getElementById('statAvailTrucks').textContent = trucks.filter(t=>t.status==='AVAILABLE').length;
  document.getElementById('statEnRouteTrucks').textContent = trucks.filter(t=>t.status!=='AVAILABLE').length;
}

function renderBinGrid(){
  const grid = document.getElementById('binGrid');
  grid.innerHTML = bins.map(b=>{
    const s = statusOf(b.fill);
    const hrs = predictHours(b.fill,b.rate);
    return `<div class="bin-card" onclick="openModal('${b.id}')">
      <div class="bhead">
        <div><div class="bid">${b.id}</div><div class="ward">📍 ${b.ward}</div></div>
        <div class="gauge">${gaugeSVG(b.fill,s)}<div class="gtext" style="position:absolute;">${b.fill}%</div></div>
      </div>
      <div class="brow"><span class="pill ${s}">${statusLabel(s)}</span></div>
      <div class="meta">Predicted overflow: <b class="mono">${b.fill>=100?'now':hrs+'h'}</b><br>Last collection: ${b.lastCollection}</div>
    </div>`;
  }).join('');
}

function renderPredictions(){
  const grid = document.getElementById('predictionGrid');
  grid.innerHTML = bins.map(b=>{
    const s = statusOf(b.fill);
    const proj = projection(b.fill,b.rate);
    const hrs = predictHours(b.fill,b.rate);
    return `<div class="bin-card" style="cursor:default;" onclick="openModal('${b.id}')">
      <div class="bhead"><div><div class="bid">${b.id}</div><div class="ward">📍 ${b.ward}</div></div><span class="pill ${s}">${statusLabel(s)}</span></div>
      <table class="predict-table">
        ${proj.map(p=>`<tr><td>${p.h===0?'Now':'+'+p.h+'h'}</td><td style="text-align:right;">${p.pct}%</td></tr>`).join('')}
      </table>
      <div class="meta">${b.fill<100? '⚠️ Predicted to overflow within approx. '+hrs+'h' : '🔴 Already overflowing'}</div>
    </div>`;
  }).join('');
}

function renderDashboardLists(){
  const overflow = [...bins].filter(b=>predictHours(b.fill,b.rate)<=6).sort((a,b)=>predictHours(a.fill,a.rate)-predictHours(b.fill,b.rate));
  document.getElementById('dashOverflowList').innerHTML = overflow.length? overflow.map(b=>
    `<div class="list-row"><span>${b.id} <span style="color:var(--muted)">· ${b.ward}</span></span><span class="mono">${predictHours(b.fill,b.rate)}h</span></div>`
  ).join('') : '<div style="color:var(--muted); font-size:13px;">No bins predicted to overflow soon.</div>';

  const ranked = [...bins].sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,5);
  document.getElementById('dashPriorityList').innerHTML = ranked.map((b,i)=>{
    const s = statusOf(b.fill);
    const icon = s==='critical'?'🔴':s==='warning'?'⚠️':'🟢';
    return `<div class="list-row"><span>${icon} ${i+1}. ${b.id} — ${b.fill}%</span><span class="mono" style="color:var(--muted);">${b.ward}</span></div>`;
  }).join('');
}

function renderTrucks(){
  const grid = document.getElementById('truckGrid');
  grid.innerHTML = trucks.map(t=>{
    const color = t.status==='AVAILABLE'?'#3ECF6E':'#F2B84B';
    return `<div class="truck-card">
      <div class="thead"><span class="bid display" style="font-weight:700;">${t.id}</span>
      <span class="pill ${t.status==='AVAILABLE'?'normal':'warning'}">${t.status==='AVAILABLE'?'🟢 AVAILABLE':'🚛 EN ROUTE'}</span></div>
      <div style="font-size:11.5px; color:var(--muted); margin-top:10px;" class="mono">CAPACITY ${t.capacity}%</div>
      <div class="cap-bar"><div class="fill" style="width:${t.capacity}%; background:${color};"></div></div>
      ${t.route?`<div style="font-size:12px; color:var(--muted); margin-top:10px;">Route: ${t.route}</div>`:''}
      <div class="truck-actions">
        <button class="btn ${t.status!=='AVAILABLE'?'secondary':''}" ${t.status!=='AVAILABLE'?'disabled':''} onclick="dispatchTruck('${t.id}')">Dispatch Truck</button>
        <button class="btn secondary" ${t.status==='AVAILABLE'?'disabled':''} onclick="completeCollection('${t.id}')">Complete Collection</button>
      </div>
    </div>`;
  }).join('');
}

function dispatchTruck(id){
  const t = trucks.find(x=>x.id===id);
  const priBin = [...bins].sort((a,b)=>priorityScore(b)-priorityScore(a))[0];
  t.status='EN ROUTE'; t.route = `Depot → ${priBin.id}`;
  addAlert('info','COLLECTION', `${t.id} assigned to ${priBin.id}.`);
  renderTrucks(); renderStats();
}
function completeCollection(id){
  const t = trucks.find(x=>x.id===id);
  t.status='AVAILABLE'; t.route=null; t.capacity=Math.max(10,t.capacity-30);
  addAlert('info','COLLECTION', `${t.id} completed collection and returned to depot.`);
  renderTrucks(); renderStats();
}

function addAlert(level,title,text){
  alerts.unshift({level,title,text,time:'just now'});
  renderAlerts();
}
function renderAlerts(){
  const iconMap={critical:'🔴',warning:'⚠️',info:'🚛'};
  const bgMap={critical:'var(--red-dim)',warning:'var(--amber-dim)',info:'#1E3A5C'};
  document.getElementById('alertList').innerHTML = alerts.map(a=>`
    <div class="alert-item">
      <div class="aicon" style="background:${bgMap[a.level]};">${iconMap[a.level]}</div>
      <div class="atext"><div class="t1" style="color:${a.level==='critical'?'var(--red)':a.level==='warning'?'var(--amber)':'#7FB7FF'}">${a.title}</div><div class="t2">${a.text}</div></div>
      <div class="atime">${a.time}</div>
    </div>`).join('');
}

function renderWardScore(){
  const critical = bins.filter(b=>statusOf(b.fill)==='critical').length;
  const avgFill = bins.reduce((s,b)=>s+b.fill,0)/bins.length;
  const overflowSoon = bins.filter(b=>predictHours(b.fill,b.rate)<=4).length;
  let score = 100 - critical*9 - Math.max(0,avgFill-50)*0.6 - overflowSoon*4;
  score = Math.max(0, Math.min(100, Math.round(score)));
  document.getElementById('wardScoreNum').textContent = score;
  const label = score>=80?'GOOD':score>=55?'FAIR':'POOR';
  const color = score>=80?'#3ECF6E':score>=55?'#F2B84B':'#FF5C5C';
  const badge = document.getElementById('wardBadge');
  badge.textContent = label;
  badge.style.color = color;
  badge.style.background = score>=80?'var(--green-dim)':score>=55?'var(--amber-dim)':'var(--red-dim)';
  const r=46, circ=2*Math.PI*r;
  const ring = document.getElementById('wardRingFill');
  ring.setAttribute('stroke-dasharray', circ);
  ring.setAttribute('stroke-dashoffset', circ - (score/100)*circ);
  ring.setAttribute('stroke', color);
}

let fillChartInst=null, statusChartInst=null;
function renderAnalytics(){
  const avgFill = Math.round(bins.reduce((s,b)=>s+b.fill,0)/bins.length);
  document.getElementById('anAvgFill').textContent = avgFill+'%';
  document.getElementById('anOverflow').textContent = bins.filter(b=>predictHours(b.fill,b.rate)<=6).length;
  document.getElementById('anUtil').textContent = Math.round(trucks.reduce((s,t)=>s+t.capacity,0)/trucks.length)+'%';

  const hours = ['-12h','-10h','-8h','-6h','-4h','-2h','Now'];
  const base = avgFill;
  const history = hours.map((h,i)=> Math.max(10, Math.round(base - (hours.length-1-i)*3 + (i%2?2:-1))));
  const ctx1 = document.getElementById('fillChart');
  if(fillChartInst) fillChartInst.destroy();
  fillChartInst = new Chart(ctx1, {
    type:'line',
    data:{labels:hours, datasets:[{label:'Avg fill %', data:history, borderColor:'#3ECF6E', backgroundColor:'rgba(62,207,110,.12)', fill:true, tension:.35, pointRadius:3}]},
    options:{plugins:{legend:{display:false}}, scales:{y:{min:0,max:100,ticks:{color:'#7FA091'},grid:{color:'#1F3A31'}}, x:{ticks:{color:'#7FA091'},grid:{display:false}}}}
  });

  const n = bins.filter(b=>statusOf(b.fill)==='normal').length;
  const w = bins.filter(b=>statusOf(b.fill)==='warning').length;
  const c = bins.filter(b=>statusOf(b.fill)==='critical').length;
  const ctx2 = document.getElementById('statusChart');
  if(statusChartInst) statusChartInst.destroy();
  statusChartInst = new Chart(ctx2, {
    type:'doughnut',
    data:{labels:['Normal','Warning','Critical'], datasets:[{data:[n,w,c], backgroundColor:['#3ECF6E','#F2B84B','#FF5C5C'], borderWidth:0}]},
    options:{plugins:{legend:{labels:{color:'#E9F2EC'}}}}
  });
}

/* ---------------- MODAL ---------------- */
function openModal(id){
  activeBinId = id;
  const b = bins.find(x=>x.id===id);
  document.getElementById('modalBinId').textContent = b.id;
  document.getElementById('modalWard').textContent = '📍 '+b.ward;
  document.getElementById('modalLastCollection').textContent = b.lastCollection;
  document.getElementById('fillSlider').value = b.fill;
  updateModalUI(b.fill);
  document.getElementById('binOverlay').classList.add('show');
}
function closeModal(){ document.getElementById('binOverlay').classList.remove('show'); }
function onSliderChange(val){
  const b = bins.find(x=>x.id===activeBinId);
  b.fill = parseInt(val);
  updateModalUI(b.fill);
  renderAll();
}
function updateModalUI(fill){
  const b = bins.find(x=>x.id===activeBinId);
  const s = statusOf(fill);
  document.getElementById('modalPct').textContent = fill+'%';
  document.getElementById('modalPct').style.color = s==='critical'?'var(--red)':s==='warning'?'var(--amber)':'var(--green)';
  const pill = document.getElementById('modalStatusPill');
  pill.textContent = statusLabel(s); pill.className='pill '+s;
  const box = document.getElementById('modalAlertBox');
  if(s==='critical'){ box.className='alert-box show'; box.style.background='var(--red-dim)'; box.style.color='var(--red)'; box.textContent='⚠️ Bin requires immediate collection'; }
  else if(s==='warning'){ box.className='alert-box show'; box.style.background='var(--amber-dim)'; box.style.color='var(--amber)'; box.textContent='⚠️ Approaching capacity — monitor closely'; }
  else { box.className='alert-box'; }
  const proj = projection(fill, b.rate);
  document.getElementById('modalPredictTable').innerHTML = proj.map(p=>`<tr><td>${p.h===0?'Now':'+'+p.h+' hrs'}</td><td style="text-align:right;">${p.pct}%</td></tr>`).join('');
  const rank = [...bins].sort((a,b2)=>priorityScore(b2)-priorityScore(a)).findIndex(x=>x.id===b.id)+1;
  document.getElementById('modalPriority').textContent = '#'+rank+' of '+bins.length;
}

/* ---------------- MAP ---------------- */
let leafletMap=null, binMarkers=[], truckMarker=null, routeLine=null;
const depot = [28.6130,77.2100];
function initMap(){
  leafletMap = L.map('map', {zoomControl:true}).setView(depot, 13.4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution:'© OpenStreetMap contributors', maxZoom:19}).addTo(leafletMap);
  L.marker(depot, {icon: L.divIcon({className:'', html:'<div style="font-size:22px;">🏢</div>', iconSize:[24,24]})}).addTo(leafletMap).bindPopup('<b>Depot</b>');
  refreshMapMarkers();
}
function colorDot(s){ return s==='critical'?'🔴':s==='warning'?'🟡':'🟢'; }
function refreshMapMarkers(){
  if(!leafletMap) return;
  binMarkers.forEach(m=>leafletMap.removeLayer(m));
  binMarkers = bins.map(b=>{
    const s = statusOf(b.fill);
    const m = L.marker(b.coord, {icon: L.divIcon({className:'', html:`<div style="font-size:20px;">${colorDot(s)}</div>`, iconSize:[22,22]})}).addTo(leafletMap);
    m.bindPopup(`<b>${b.id}</b><br>Fill: ${b.fill}%<br>Status: ${s.charAt(0).toUpperCase()+s.slice(1)}<br>Priority: ${priorityScore(b)>120?'High':priorityScore(b)>80?'Medium':'Low'}`);
    return m;
  });
}
function generateRoute(){
  const priorityBins = [...bins].sort((a,b)=>priorityScore(b)-priorityScore(a)).slice(0,4);
  const routeCoords = [depot, ...priorityBins.map(b=>b.coord), depot];
  if(routeLine) leafletMap.removeLayer(routeLine);
  routeLine = L.polyline(routeCoords, {color:'#3ECF6E', weight:3, dashArray:'6,6'}).addTo(leafletMap);
  leafletMap.fitBounds(routeLine.getBounds(), {padding:[30,30]});

  const stepsHtml = ['<div class="route-step depot"><div class="node"></div>&nbsp;🏢 Depot</div>']
    .concat(priorityBins.map(b=>{
      const s=statusOf(b.fill);
      return `<div class="route-line"></div><div class="route-step ${s==='critical'?'crit':s==='warning'?'warn':''}"><div class="node"></div>&nbsp;${colorDot(s)} ${b.id} — ${b.fill}%</div>`;
    }))
    .concat(['<div class="route-line"></div><div class="route-step depot"><div class="node"></div>&nbsp;🏢 Depot</div>']);
  document.getElementById('routeSteps').innerHTML = stepsHtml.join('');

  const dist = (priorityBins.length*1.8 + 3.4).toFixed(1);
  const time = Math.round(priorityBins.length*9 + 12);
  const availTruck = trucks.find(t=>t.status==='AVAILABLE');
  document.getElementById('routeStats').innerHTML = `
    <div><div class="n">${priorityBins.length}</div><div class="l">BINS</div></div>
    <div><div class="n">${dist} km</div><div class="l">DISTANCE</div></div>
    <div><div class="n">${time} min</div><div class="l">EST. TIME</div></div>
    <div><div class="n">${availTruck? availTruck.id : '—'}</div><div class="l">TRUCK</div></div>`;
  document.getElementById('routeBox').classList.add('show');
  addAlert('info','ROUTE', `Collection route generated for ${priorityBins.length} priority bins.`);
}

/* ---------------- COMPARISON ENGINE: TRADITIONAL vs AI WASTEGUARD ---------------- */
// Runs a 30-day simulation of both dispatch strategies over the same underlying
// bin fill-rate data, to produce defensible comparison numbers.
const DEPOT_DIST_PER_BIN_KM = 1.8; // avg km cost of adding one bin to a route (matches generateRoute() estimate)
const BASE_ROUTE_KM = 3.4;         // fixed depot-to-first-bin / return overhead
const FUEL_KM_PER_L = 4.2;         // simple assumed truck fuel economy for estimate purposes

function simulateTraditional(days, intervalDays){
  // Traditional: every bin gets visited on a fixed schedule regardless of fill level.
  // Between visits, bins fill continuously at their own rate and can overflow.
  let fillState = bins.map(b=>b.fill);
  let overflowCount = 0, trips = 0, distanceKm = 0, efficientTrips = 0, totalTrips = 0;

  for(let day=1; day<=days; day++){
    // fill increases daily based on each bin's rate (rate is "%/hour" in the live sim; use a scaled daily version)
    fillState = fillState.map((f,i)=> Math.min(140, f + bins[i].rate*3)); // 140 allows counting overflow overshoot
    fillState.forEach(f=>{ if(f>=100) overflowCount++; });

    if(day % intervalDays === 0){
      // Traditional collection visits ALL bins on schedule day
      trips++;
      distanceKm += BASE_ROUTE_KM + bins.length*DEPOT_DIST_PER_BIN_KM;
      fillState.forEach((f,i)=>{
        totalTrips++;
        if(f>=70) efficientTrips++; // was this stop actually worth making?
        fillState[i] = Math.max(0, f<100 ? 0 : 0); // reset collected bin
      });
    }
  }
  const fuelL = distanceKm / FUEL_KM_PER_L;
  return { overflowCount, trips, distanceKm: Math.round(distanceKm), fuelL: Math.round(fuelL), efficientTrips, totalTrips };
}

function simulateAI(days){
  // AI WasteGuard: each day, only bins predicted to cross 90% within the next
  // ~24h window (or already ≥90%) get dispatched, using the same priority logic as the live app.
  let fillState = bins.map(b=>b.fill);
  let overflowCount = 0, trips = 0, distanceKm = 0, efficientTrips = 0, totalTrips = 0;

  for(let day=1; day<=days; day++){
    fillState = fillState.map((f,i)=> Math.min(140, f + bins[i].rate*3));
    fillState.forEach(f=>{ if(f>=100) overflowCount++; });

    // priority dispatch: collect any bin projected to hit 90%+ within the next day
    const dueBinIdx = fillState.map((f,i)=> (f + bins[i].rate*3 >= 90) ? i : -1).filter(i=>i>=0);

    if(dueBinIdx.length>0){
      trips++;
      distanceKm += BASE_ROUTE_KM + dueBinIdx.length*DEPOT_DIST_PER_BIN_KM;
      dueBinIdx.forEach(i=>{
        totalTrips++;
        if(fillState[i]>=70) efficientTrips++;
        fillState[i] = 0;
      });
    }
  }
  const fuelL = distanceKm / FUEL_KM_PER_L;
  return { overflowCount, trips, distanceKm: Math.round(distanceKm), fuelL: Math.round(fuelL), efficientTrips, totalTrips };
}

function pctDelta(oldV, newV){
  if(oldV===0) return '0%';
  const d = ((newV-oldV)/oldV*100);
  return (d<=0? '↓ ' : '↑ ') + Math.abs(Math.round(d)) + '%';
}

let cmpTripsChartInst=null, cmpEffChartInst=null;
function runComparison(){
  const interval = parseInt(document.getElementById('tradIntervalSlider').value);
  document.getElementById('cmpTradDays').textContent = interval;
  const days = 30;
  const trad = simulateTraditional(days, interval);
  const ai = simulateAI(days);

  document.getElementById('comparisonStats').style.display='grid';
  document.getElementById('comparisonCharts').style.display='grid';
  document.getElementById('comparisonWhy').style.display='block';

  document.getElementById('cmpOverflowTrad').textContent = trad.overflowCount;
  document.getElementById('cmpOverflowAI').textContent = ai.overflowCount;
  document.getElementById('cmpOverflowDelta').textContent = pctDelta(trad.overflowCount, ai.overflowCount) + ' overflow incidents vs traditional';

  document.getElementById('cmpTripsTrad').textContent = trad.trips;
  document.getElementById('cmpTripsAI').textContent = ai.trips;
  document.getElementById('cmpTripsDelta').textContent = pctDelta(trad.trips, ai.trips) + ' total trips vs traditional';

  document.getElementById('cmpDistTrad').textContent = trad.distanceKm+' km';
  document.getElementById('cmpDistAI').textContent = ai.distanceKm+' km';
  document.getElementById('cmpDistDelta').textContent = pctDelta(trad.distanceKm, ai.distanceKm) + ' distance vs traditional';

  document.getElementById('cmpFuelTrad').textContent = trad.fuelL+' L';
  document.getElementById('cmpFuelAI').textContent = ai.fuelL+' L';
  document.getElementById('cmpFuelDelta').textContent = pctDelta(trad.fuelL, ai.fuelL) + ' fuel vs traditional';

  // Trips chart
  const ctx1 = document.getElementById('cmpTripsChart');
  if(cmpTripsChartInst) cmpTripsChartInst.destroy();
  cmpTripsChartInst = new Chart(ctx1, {
    type:'bar',
    data:{ labels:['Trips','Distance (km)','Fuel (L)','Overflow incidents'],
      datasets:[
        {label:'Traditional', data:[trad.trips, trad.distanceKm, trad.fuelL, trad.overflowCount], backgroundColor:'#5A7B6C'},
        {label:'AI WasteGuard', data:[ai.trips, ai.distanceKm, ai.fuelL, ai.overflowCount], backgroundColor:'#3ECF6E'}
      ]},
    options:{ plugins:{legend:{labels:{color:'#E9F2EC'}}}, scales:{ y:{ticks:{color:'#7FA091'},grid:{color:'#1F3A31'}}, x:{ticks:{color:'#7FA091'},grid:{display:false}} } }
  });

  // Efficiency chart (% of trips to bins that were actually ≥70% full)
  const tradEff = trad.totalTrips? Math.round(trad.efficientTrips/trad.totalTrips*100) : 0;
  const aiEff = ai.totalTrips? Math.round(ai.efficientTrips/ai.totalTrips*100) : 0;
  const ctx2 = document.getElementById('cmpEfficiencyChart');
  if(cmpEffChartInst) cmpEffChartInst.destroy();
  cmpEffChartInst = new Chart(ctx2, {
    type:'doughnut',
    data:{ labels:['Traditional efficiency %','AI WasteGuard efficiency %'],
      datasets:[{ data:[tradEff, aiEff], backgroundColor:['#5A7B6C','#3ECF6E'], borderWidth:0 }] },
    options:{ plugins:{legend:{labels:{color:'#E9F2EC'}}} }
  });

  addAlert('info','COMPARISON', `30-day simulation run: AI WasteGuard reduced overflow incidents ${pctDelta(trad.overflowCount, ai.overflowCount)} vs traditional.`);
}

/* ---------------- INIT ---------------- */
renderAll();
initMap();
