(function () {
    const $ = id => document.getElementById(id);
    const {api, chart, num, pct, COLORS, MONTHS, DAYS, severityDatasets} = RS;
    const FILTERS = ["district", "year", "weather_conditions", "road_surface_conditions", "light_conditions",
        "road_type", "urban_or_rural_area", "speed_limit", "junction_detail", "junction_control",
        "special_conditions_at_site", "carriageway_hazards"];
    let data = null, request = 0;
    const stacked = (horizontal, extra = {}) => ({indexAxis: horizontal ? "y" : "x",
        scales: {x: {stacked: true}, y: {stacked: true}}, plugins: {legend: {position: "bottom"}}, ...extra});

    async function init() {
        const options = await api("/dashboard/filters");
        const params = new URLSearchParams(location.search);
        FILTERS.forEach(key => { $(key).innerHTML = RS.options(options[key] || [], params.get(key), key === "district" ? "All districts" : key === "year" ? "All years" : "All"); });
        FILTERS.forEach(key => $(key).addEventListener("change", load));
        $("reset").onclick = () => { FILTERS.forEach(key => $(key).value = ""); load(); };
        await load();
    }
    async function load() {
        const mine = ++request, filter = {};
        FILTERS.forEach(key => { if ($(key).value) filter[key] = $(key).value; });
        const query = new URLSearchParams(filter).toString();
        history.replaceState(null, "", query ? `?${query}` : location.pathname);
        RS.clearNotice(); $("loading").textContent = "Loading filtered analytics...";
        try { const result = await api(`/dashboard/eda?${query}`); if (mine !== request) return; data = result; draw(); }
        catch (error) { RS.notice(error.message); }
        finally { if (mine === request) $("loading").textContent = ""; }
    }
    function draw() {
        const {cards, yearly, monthly, districts, heatmap, conditions, filter} = data;
        ["total", "fatal", "serious", "slight"].forEach(k => $(k).textContent = num(cards[k]));
        document.querySelectorAll("[data-insight]").forEach(el => el.textContent = data.insights[el.dataset.insight] || "");
        chart("yearlyChart", {type:"bar", data:{labels:yearly.map(r=>r.year), datasets:severityDatasets(yearly)}, options:stacked(false)});
        const months = MONTHS.map((_,i)=>monthly.find(r=>r.month===i+1)||{fatal:0,serious:0,slight:0});
        chart("monthlyChart", {type:"bar", data:{labels:MONTHS,datasets:severityDatasets(months)}, options:stacked(false)});
        const rows=[...districts.top]; if(districts.selected&&!rows.some(r=>r.district===filter.district)) rows.push(districts.selected);
        chart("districtChart", {type:"bar",data:{labels:rows.map(r=>r.district),datasets:[{label:"Accidents",data:rows.map(r=>r.total),backgroundColor:rows.map(r=>!filter.district||r.district===filter.district?COLORS.primary:COLORS.grey)}]},options:{indexAxis:"y",plugins:{legend:{display:false}}}});
        chart("severityChart", {type:"doughnut",data:{labels:["Fatal","Serious","Slight"].map((n,i)=>`${n} ${pct([cards.fatal,cards.serious,cards.slight][i],cards.total).toFixed(1)}%`),datasets:[{data:[cards.fatal,cards.serious,cards.slight],backgroundColor:[COLORS.fatal,COLORS.serious,COLORS.slight]}]},options:{plugins:{legend:{position:"bottom"}}}});
        drawHeatmap(heatmap); drawConditions();
    }
    function drawHeatmap(cells) {
        const max=Math.max(1,...cells.map(c=>c.total)), lookup=new Map(cells.map(c=>[`${c.weekday}-${c.hour}`,c.total])), hours=[...Array(24).keys()];
        $("heatmap").innerHTML=`<div class="heatmap"><span></span>${hours.map(h=>`<span>${h}</span>`).join("")}${DAYS.map((name,d)=>`<span>${name}</span>`+hours.map(h=>{const value=lookup.get(`${d+1}-${h}`)||0;return `<span class="cell" style="background:rgba(37,99,235,${(0.06+0.94*value/max).toFixed(3)})" title="${name} ${h}:00 — ${num(value)} accidents"></span>`;}).join("")).join("")}</div><div class="heatmap-scale">0 <i></i> ${num(max)} accidents</div>`;
    }
    function drawConditions() {
        if(!data)return;
        const key=$("condition").value, rows=data.conditions[key]||[];
        chart("conditionChart",{type:"bar",data:{labels:rows.map(r=>`${r.value} (n=${num(r.total)})`),datasets:["fatal","serious","slight"].map(s=>({label:s[0].toUpperCase()+s.slice(1),backgroundColor:COLORS[s],data:rows.map(r=>Number(pct(r[s],r.total).toFixed(2)))}))},options:stacked(true,{scales:{x:{stacked:true,max:100,ticks:{callback:v=>`${v}%`}},y:{stacked:true}}})});
        $("conditionInsight").textContent=data.insights[key]||"";
    }
    $("condition").onchange=drawConditions;
    init().catch(error=>RS.notice(error.message));
})();