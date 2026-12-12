const STORAGE_KEY = 'minimal_health_dashboard_v1';
let trendChartInstance = null;
let waterChartInstance = null;

// 預設日期設為今天
document.getElementById('inDate').valueAsDate = new Date();

function getRecords() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  return JSON.parse(raw).sort((a, b) => a.date.localeCompare(b.date));
}

function saveRecords(records) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  renderAll();
}

function evaluateStatus(rec) {
  const alerts = [];
  if (rec.sleep < 6.5) alerts.push('睡眠不足');
  if (rec.water < 1800) alerts.push('飲水偏少');
  if (rec.steps < 6000) alerts.push('步數偏低');
  if (rec.sys >= 130 || rec.dia >= 85) alerts.push('血壓偏高');
  return alerts;
}

function setBadge(el, text, type) {
  el.textContent = text;
  el.className = 'px-2.5 py-0.5 text-xs font-medium rounded-full ';
  if (type === 'ok') el.className += 'bg-emerald-50 text-emerald-600';
  else if (type === 'warn') el.className += 'bg-amber-50 text-amber-600';
  else if (type === 'danger') el.className += 'bg-rose-50 text-rose-600';
  else el.className += 'bg-slate-100 text-slate-500';
}

function renderAll() {
  const records = getRecords();
  const recent7 = records.slice(-7);

  // 1. 更新 KPI 卡片
  if (records.length === 0) {
    document.getElementById('valSleep').textContent = '--';
    document.getElementById('valWater').textContent = '--';
    document.getElementById('valSteps').textContent = '--';
    document.getElementById('valBp').textContent = '-- / --';
    ['badgeSleep', 'badgeWater', 'badgeSteps', 'badgeBp'].forEach(id => {
      setBadge(document.getElementById(id), '尚無資料', 'neutral');
    });
  } else {
    const latest = records[records.length - 1];
    document.getElementById('valSleep').textContent = latest.sleep;
    setBadge(document.getElementById('badgeSleep'), latest.sleep >= 7 ? '目標 7-8h・正常' : '略少・需注意', latest.sleep >= 7 ? 'ok' : 'warn');

    document.getElementById('valWater').textContent = latest.water.toLocaleString();
    setBadge(document.getElementById('badgeWater'), latest.water >= 2000 ? '目標 2000ml・達標' : '目標 2000ml・略少', latest.water >= 2000 ? 'ok' : 'warn');

    document.getElementById('valSteps').textContent = latest.steps.toLocaleString();
    setBadge(document.getElementById('badgeSteps'), latest.steps >= 8000 ? '目標 8000・達標' : '未達 8000 步', latest.steps >= 8000 ? 'ok' : 'warn');

    document.getElementById('valBp').textContent = `${latest.sys} / ${latest.dia}`;
    const bpOk = latest.sys < 130 && latest.dia < 85;
    setBadge(document.getElementById('badgeBp'), bpOk ? '數值穩定・正常' : '血壓偏高・留意', bpOk ? 'ok' : 'danger');
  }

  // 2. 更新歷史表格（新到舊）
  const tbody = document.getElementById('historyBody');
  document.getElementById('tableTitle').textContent = `歷史紀錄明細（共 ${records.length} 筆）`;
  tbody.innerHTML = '';

  if (records.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" class="py-8 text-center text-slate-400">目前尚無健康紀錄，請從上方新增或點擊「載入 7 天範例資料」</td></tr>`;
  } else {
    [...records].reverse().forEach(rec => {
      const alerts = evaluateStatus(rec);
      const statusHtml = alerts.length === 0
        ? `<span class="px-2.5 py-0.5 text-xs font-medium rounded-full bg-emerald-50 text-emerald-600">正常</span>`
        : `<span class="px-2.5 py-0.5 text-xs font-medium rounded-full bg-amber-50 text-amber-600">${alerts.join('、')}</span>`;

      const tr = document.createElement('tr');
      tr.className = 'hover:bg-slate-50/80 transition';
      tr.innerHTML = `
        <td class="py-3.5 px-5 font-medium text-slate-800">${rec.date}</td>
        <td class="py-3.5 px-5">${rec.sleep} hr</td>
        <td class="py-3.5 px-5">${rec.water.toLocaleString()} ml</td>
        <td class="py-3.5 px-5">${rec.steps.toLocaleString()} 步</td>
        <td class="py-3.5 px-5">${rec.sys} / ${rec.dia}</td>
        <td class="py-3.5 px-5">${statusHtml}</td>
        <td class="py-3.5 px-5 text-right">
          <button onclick="deleteRecord('${rec.date}')" class="text-xs text-slate-400 hover:text-rose-600 px-2 py-1 rounded transition">刪除</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  renderCharts(recent7);
}

function renderCharts(data) {
  const labels = data.map(d => d.date.slice(5));

  // 銷毀舊實例避免畫布重疊閃爍
  if (trendChartInstance) trendChartInstance.destroy();
  if (waterChartInstance) waterChartInstance.destroy();

  const ctx1 = document.getElementById('trendChart').getContext('2d');
  trendChartInstance = new Chart(ctx1, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: '睡眠時數 (hr)',
          data: data.map(d => d.sleep),
          borderColor: '#4E8A96',
          backgroundColor: '#4E8A96',
          yAxisID: 'ySleep',
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 3.5
        },
        {
          label: '收縮壓 (mmHg)',
          data: data.map(d => d.sys),
          borderColor: '#334155',
          backgroundColor: '#334155',
          yAxisID: 'yBp',
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 3
        },
        {
          label: '舒張壓 (mmHg)',
          data: data.map(d => d.dia),
          borderColor: '#E11D48',
          backgroundColor: '#E11D48',
          yAxisID: 'yBp',
          tension: 0.35,
          borderWidth: 2,
          pointRadius: 3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } },
      scales: {
        x: { grid: { display: false } },
        ySleep: { type: 'linear', position: 'left', min: 0, max: 12, grid: { color: '#F1F5F9' } },
        yBp: { type: 'linear', position: 'right', min: 50, max: 160, grid: { display: false } }
      }
    }
  });

  const ctx2 = document.getElementById('waterChart').getContext('2d');
  waterChartInstance = new Chart(ctx2, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: '飲水量 (ml)',
          data: data.map(d => d.water),
          backgroundColor: data.map(d => d.water >= 2000 ? '#4E8A96' : '#8BB5BE'),
          borderRadius: 6,
          barPercentage: 0.55
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, max: 2800, grid: { color: '#F1F5F9' } }
      }
    }
  });
}

// 表單送出與驗證
document.getElementById('recordForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const date = document.getElementById('inDate').value;
  const sleep = parseFloat(document.getElementById('inSleep').value);
  const water = parseInt(document.getElementById('inWater').value, 10);
  const steps = parseInt(document.getElementById('inSteps').value, 10);
  const sys = parseInt(document.getElementById('inSys').value, 10);
  const dia = parseInt(document.getElementById('inDia').value, 10);

  if (sys <= dia) {
    alert('輸入異常：收縮壓必須大於舒張壓，請重新確認！');
    return;
  }

  const records = getRecords().filter(r => r.date !== date);
  records.push({ date, sleep, water, steps, sys, dia });
  saveRecords(records);
});

window.deleteRecord = (date) => {
  const updated = getRecords().filter(r => r.date !== date);
  saveRecords(updated);
};

// 載入 7 天範例資料
document.getElementById('btnLoadSample').addEventListener('click', () => {
  const sample = [
    { date: '2026-12-06', sleep: 6.0, water: 1700, steps: 6400, sys: 122, dia: 78 },
    { date: '2026-12-07', sleep: 6.5, water: 1750, steps: 7100, sys: 126, dia: 81 },
    { date: '2026-12-08', sleep: 7.5, water: 2300, steps: 9200, sys: 116, dia: 74 },
    { date: '2026-12-09', sleep: 6.5, water: 1650, steps: 5800, sys: 121, dia: 79 },
    { date: '2026-12-10', sleep: 8.0, water: 1850, steps: 8600, sys: 132, dia: 85 },
    { date: '2026-12-11', sleep: 7.5, water: 1450, steps: 7500, sys: 119, dia: 75 },
    { date: '2026-12-12', sleep: 7.5, water: 1650, steps: 8420, sys: 118, dia: 76 }
  ];
  saveRecords(sample);
});

document.getElementById('btnClearAll').addEventListener('click', () => {
  if (confirm('確定要清空所有健康紀錄嗎？')) {
    localStorage.removeItem(STORAGE_KEY);
    renderAll();
  }
});

renderAll();