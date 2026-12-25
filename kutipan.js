let dataKutipan = {};

function muatKutipan() {
  return fetch("kutipan.json", { signal: AbortSignal.timeout(6000) })
    .then(r => (r.ok ? r.json() : {}))
    .then(d => { dataKutipan = d; })
    .catch(err => console.error("Gagal memuat kutipan:", err));
}

function cariKutipan(doi) {
  return dataKutipan[(doi || "").trim().toLowerCase()];
}

function inisial(depan) {
  return depan.split(/\s+/).filter(Boolean)
    .map(kata => kata.split("-").map(b => b[0].toUpperCase() + ".").join("-"))
    .join(" ");
}

function gabung(nama, penghubung) {
  if (nama.length < 3) return nama.join(penghubung === "&" ? ", & " : " and ");
  return nama.slice(0, -1).join(", ") + ", " + penghubung + " " + nama[nama.length - 1];
}

// Tiap gaya menghasilkan potongan teks; potongan { m: "..." } dicetak miring.
function kutipanApa(k, doi) {
  const penulis = gabung(k.penulis.map(([d, b]) => (d ? `${b}, ${inisial(d)}` : b)), "&");
  const awal = `${penulis} (${k.tahun}). ${k.judul}. `;
  const tautan = ` https://doi.org/${doi}`;
  if (k.jenis === "jurnal") {
    const nomor = k.nomor ? `(${k.nomor})` : "";
    const letak = k.halaman || (k.artikel ? `Article ${k.artikel}` : "");
    return [awal, { m: k.wadah }, ", ", { m: k.volume }, `${nomor}${letak ? ", " + letak : ""}.${tautan}`];
  }
  const halaman = k.halaman ? ` (pp. ${k.halaman})` : "";
  return [awal + "In ", { m: k.wadah }, `${halaman}. ${k.penerbit}.${tautan}`];
}

function kutipanIeee(k, doi) {
  const nama = k.penulis.map(([d, b]) => (d ? `${inisial(d)} ${b}` : b));
  const penulis = nama.length > 6 ? `${nama[0]} et al.` : gabung(nama, "and");
  const awal = `${penulis}, "${k.judul}," `;
  if (k.jenis === "jurnal") {
    const rinci = [`vol. ${k.volume}`];
    if (k.nomor) rinci.push(`no. ${k.nomor}`);
    if (k.halaman) rinci.push(`pp. ${k.halaman}`);
    else if (k.artikel) rinci.push(`Art. no. ${k.artikel}`);
    return [awal, { m: k.wadah }, `, ${rinci.join(", ")}, ${k.tahun}, doi: ${doi}.`];
  }
  const rinci = [k.lokasi, k.tahun, k.halaman ? `pp. ${k.halaman}` : ""].filter(Boolean);
  return [awal + "in ", { m: k.wadah }, `, ${rinci.join(", ")}, doi: ${doi}.`];
}

function kutipanBibtex(k, doi) {
  const aman = t => String(t).replace(/([&%#])/g, "\\$1");
  const huruf = t => t.toLowerCase().replace(/[^a-z0-9]/g, "");
  const kata = k.judul.split(/\s+/).map(huruf).find(w => w.length > 3) || "";
  const kunci = huruf(k.penulis[0][1]) + k.tahun + kata;
  const isian = [
    ["author", k.penulis.map(([d, b]) => (d ? `${b}, ${d}` : b)).join(" and ")],
    ["title", `{${k.judul}}`],
    [k.jenis === "jurnal" ? "journal" : "booktitle", k.wadah],
    ["volume", k.volume],
    ["number", k.nomor],
    ["pages", (k.halaman || k.artikel).replace("-", "--")],
    ["address", k.jenis === "jurnal" ? "" : k.lokasi],
    ["publisher", k.jenis === "jurnal" ? "" : k.penerbit],
    ["year", k.tahun],
    ["doi", doi]
  ].filter(([, nilai]) => nilai);
  const baris = isian.map(([n, v]) => `  ${n.padEnd(9)} = {${n === "doi" ? v : aman(v)}}`).join(",\n");
  return [`@${k.jenis === "jurnal" ? "article" : "inproceedings"}{${kunci},\n${baris}\n}`];
}

const GAYA_KUTIPAN = { apa: kutipanApa, ieee: kutipanIeee, bibtex: kutipanBibtex };

(function pasangDialogKutipan() {
  const dialog = document.getElementById("kutip");
  if (!dialog || !dialog.showModal) return;
  const teksEl = document.getElementById("kutip-teks");
  const statusEl = document.getElementById("kutip-status");
  const tombolGaya = [...dialog.querySelectorAll("[data-gaya]")];
  let doiAktif = "";
  let gayaAktif = "apa";
  let polos = "";
  let kaya = "";

  function tampil() {
    const potongan = GAYA_KUTIPAN[gayaAktif](cariKutipan(doiAktif), doiAktif);
    polos = potongan.map(p => (p.m === undefined ? p : p.m)).join("");
    kaya = potongan.map(p => (p.m === undefined ? escapeHtml(p) : `<em>${escapeHtml(p.m)}</em>`)).join("");
    teksEl.innerHTML = kaya;
    teksEl.classList.toggle("kode", gayaAktif === "bibtex");
    tombolGaya.forEach(t => t.setAttribute("aria-pressed", String(t.dataset.gaya === gayaAktif)));
    statusEl.textContent = "";
  }

  async function salin() {
    try {
      if (gayaAktif !== "bibtex" && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({
          "text/plain": new Blob([polos], { type: "text/plain" }),
          "text/html": new Blob([kaya], { type: "text/html" })
        })]);
      } else {
        await navigator.clipboard.writeText(polos);
      }
      statusEl.textContent = "Tersalin.";
    } catch (err) {
      const rentang = document.createRange();
      rentang.selectNodeContents(teksEl);
      const pilihan = getSelection();
      pilihan.removeAllRanges();
      pilihan.addRange(rentang);
      let tersalin = false;
      try { tersalin = document.execCommand("copy"); } catch (galat) { tersalin = false; }
      statusEl.textContent = tersalin ? "Tersalin." : "Teks sudah dipilih, tekan Ctrl+C atau Cmd+C untuk menyalin.";
    }
  }

  document.addEventListener("click", e => {
    const tombol = e.target.closest("[data-kutip]");
    if (!tombol || !cariKutipan(tombol.dataset.kutip)) return;
    doiAktif = tombol.dataset.kutip.trim();
    tampil();
    dialog.showModal();
  });
  tombolGaya.forEach(t => t.addEventListener("click", () => { gayaAktif = t.dataset.gaya; tampil(); }));
  document.getElementById("kutip-salin").addEventListener("click", salin);
  document.getElementById("kutip-tutup").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
})();
