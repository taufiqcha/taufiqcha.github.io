function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += c;
      }
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(field); field = ""; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ""; }
      else if (c === '\r') { /* skip */ }
      else field += c;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }

  const headers = rows.shift().map(h => h.trim());
  return rows
    .filter(r => r.some(cell => cell.trim() !== ""))
    .map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = (r[idx] || "").trim(); });
      return obj;
    });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str || "";
  return div.innerHTML;
}

function ambilCSV(url) {
  return fetch(url, { signal: AbortSignal.timeout(15000) }).then(res => {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.text();
  }).then(parseCSV);
}

async function muatPortofolio() {
  const hasil = await Promise.allSettled(
    [SHEETS_CONFIG.portofolioRepo, SHEETS_CONFIG.portofolio].map(ambilCSV)
  );
  const gagal = hasil.filter(h => h.status === "rejected");
  gagal.forEach(h => console.error("Gagal memuat sumber portofolio:", h.reason));
  if (gagal.length === hasil.length) throw gagal[0].reason;
  return hasil.flatMap(h => h.value || []);
}
