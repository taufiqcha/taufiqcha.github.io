function tombolPublikasi(row) {
  const doi = (row.DOI || "").trim();
  const file = (row.File || row.file || "").trim();
  const tombol = [];
  if (cariKutipan(doi)) tombol.push(`<button type="button" class="pill" data-kutip="${escapeHtml(doi)}" aria-haspopup="dialog" aria-label="Kutip: ${escapeHtml(row.Judul)}">Kutip</button>`);
  if (doi) tombol.push(`<a class="pill" href="https://doi.org/${escapeHtml(doi)}" target="_blank" rel="noopener" title="DOI ${escapeHtml(doi)}">DOI</a>`);
  if (file) tombol.push(`<a class="pill pill-solid" href="${escapeHtml(file)}" target="_blank" rel="noopener">PDF</a>`);
  return tombol.join("");
}

function barisPublikasi(row, i, daftar, denganJenis) {
  const ulang = i > 0 && daftar[i - 1].Tahun === row.Tahun ? " ulang" : "";
  const meta = (denganJenis ? row.Jenis + " \u00b7 " : "") + row.Venue;
  return `<li class="row">
    <span class="row-year${ulang}">${escapeHtml(row.Tahun)}</span>
    <div><h3 class="row-title">${escapeHtml(row.Judul)}</h3><p class="row-meta">${escapeHtml(meta)}</p></div>
    <div class="row-actions">${tombolPublikasi(row)}</div>
  </li>`;
}

function batasi(wadah, batas, label) {
  const anak = [...wadah.children];
  if (anak.length <= batas) return;
  const sisa = anak.slice(batas);
  sisa.forEach(el => { el.hidden = true; });
  const tombol = document.createElement("button");
  const teksBuka = `Tampilkan semua ${label} (${anak.length})`;
  tombol.type = "button";
  tombol.className = "more";
  tombol.textContent = teksBuka;
  tombol.setAttribute("aria-expanded", "false");
  tombol.addEventListener("click", () => {
    const terbuka = tombol.getAttribute("aria-expanded") === "true";
    sisa.forEach(el => { el.hidden = terbuka; });
    tombol.setAttribute("aria-expanded", String(!terbuka));
    tombol.textContent = terbuka ? teksBuka : "Tampilkan lebih sedikit";
  });
  wadah.after(tombol);
}

function loadPublikasi() {
  const daftarEl = document.getElementById("pub-list");
  const tombolSaring = [...document.querySelectorAll("#pub-saring .tab")];

  Promise.all([ambilCSV(SHEETS_CONFIG.publikasi), muatKutipan()])
    .then(([semua]) => {
      const rows = semua.sort((a, b) => (b.Tahun || "").localeCompare(a.Tahun || ""));
      const jenis = awalan => rows.filter(r => (r.Jenis || "").toLowerCase().startsWith(awalan));
      const kelompok = {
        sorotan: rows.filter(r => (r.Utama || "").toLowerCase().startsWith("y")),
        jurnal: jenis("j"),
        konferensi: jenis("k"),
        semua: rows
      };

      const tampil = kunci => {
        const daftar = kelompok[kunci];
        if (kunci === "sorotan") {
          daftarEl.innerHTML = ["Jurnal", "Konferensi"].map(nama => {
            const bagian = daftar.filter(r => r.Jenis === nama);
            return bagian.length
              ? `<li class="row-group">${nama}</li>` + bagian.map((r, i) => barisPublikasi(r, i, bagian, false)).join("")
              : "";
          }).join("");
        } else {
          daftarEl.innerHTML = daftar.map((r, i) => barisPublikasi(r, i, daftar, kunci === "semua")).join("");
        }
        tombolSaring.forEach(t => {
          const aktif = t.dataset.saring === kunci;
          t.setAttribute("aria-pressed", String(aktif));
        });
      };

      tombolSaring.forEach(t => {
        t.textContent += ` (${kelompok[t.dataset.saring].length})`;
        t.addEventListener("click", () => tampil(t.dataset.saring));
      });
      document.getElementById("stat-pub").textContent = rows.length;
      tampil("sorotan");
    })
    .catch(err => {
      daftarEl.innerHTML = `<li class="loading">Gagal memuat data publikasi.</li>`;
      console.error("Gagal memuat publikasi:", err);
    });
}

function fotoPortofolio(row) {
  const galeri = (row.Galeri || "").split(";").map(s => s.trim()).filter(Boolean).map(butir => {
    const [src, ...ket] = butir.split("|");
    return { src: src.trim(), ket: ket.join("|").trim() };
  });
  return galeri.length ? galeri : [{ src: row.Gambar, ket: "" }];
}

function renderPortfolioCard(row, i) {
  const link = (row.Link || "").trim();
  const jumlah = fotoPortofolio(row).length;
  const aksi = link
    ? `<a class="card-aksi" href="${escapeHtml(link)}" target="_blank" rel="noopener" aria-label="Lihat liputan: ${escapeHtml(row.Judul)}">Lihat liputan &rarr;</a>`
    : `<button type="button" class="card-aksi" data-foto="${i}" aria-haspopup="dialog" aria-label="Lihat foto: ${escapeHtml(row.Judul)}">Lihat foto${jumlah > 1 ? ` (${jumlah})` : ""} &rarr;</button>`;
  return `<article class="card">
    <div class="card-img"><img src="${escapeHtml(row.Gambar)}" alt="" loading="lazy"></div>
    <div class="card-body">
      <h3>${escapeHtml(row.Judul)}</h3>
      <p>${escapeHtml(row.Deskripsi)}</p>
      ${aksi}
    </div>
  </article>`;
}

const dialogFoto = document.getElementById("foto");
let fotoAktif = [];
let nomorFoto = 0;

function tampilFoto() {
  const foto = fotoAktif[nomorFoto];
  const teksEl = document.getElementById("foto-teks");
  document.getElementById("foto-gambar").src = foto.src;
  document.getElementById("foto-gambar").alt = foto.ket || document.getElementById("foto-judul").textContent;
  teksEl.textContent = foto.ket;
  teksEl.hidden = !foto.ket;
  document.getElementById("foto-hitung").textContent = `Foto ${nomorFoto + 1} dari ${fotoAktif.length}`;
}

function geserFoto(langkah) {
  nomorFoto = (nomorFoto + langkah + fotoAktif.length) % fotoAktif.length;
  tampilFoto();
}

function bukaFoto(row) {
  fotoAktif = fotoPortofolio(row);
  nomorFoto = 0;
  document.getElementById("foto-judul").textContent = row.Judul;
  document.getElementById("foto-ket").textContent = row.Deskripsi;
  document.getElementById("foto-nav").hidden = fotoAktif.length < 2;
  tampilFoto();
  dialogFoto.showModal();
}

document.getElementById("foto-sebelum").addEventListener("click", () => geserFoto(-1));
document.getElementById("foto-berikut").addEventListener("click", () => geserFoto(1));
document.getElementById("foto-tutup").addEventListener("click", () => dialogFoto.close());
dialogFoto.addEventListener("click", e => { if (e.target === dialogFoto) dialogFoto.close(); });
dialogFoto.addEventListener("keydown", e => {
  if (fotoAktif.length < 2) return;
  if (e.key === "ArrowLeft") geserFoto(-1);
  if (e.key === "ArrowRight") geserFoto(1);
});

function loadPortofolio() {
  const gridEl = document.getElementById("portfolio-grid");
  const tombolSaring = [...document.querySelectorAll("#porto-saring .tab")];

  muatPortofolio()
    .then(rows => {
      const alat = r => (r.Jenis || "").trim().toLowerCase() === "alat";
      const kelompok = { semua: rows, alat: rows.filter(alat), kegiatan: rows.filter(r => !alat(r)) };
      const label = { semua: "portofolio", alat: "alat", kegiatan: "kegiatan" };

      let tertampil = [];

      const tampil = kunci => {
        tertampil = kelompok[kunci];
        const tombolLama = gridEl.nextElementSibling;
        if (tombolLama && tombolLama.classList.contains("more")) tombolLama.remove();
        gridEl.innerHTML = kelompok[kunci].length
          ? kelompok[kunci].map(renderPortfolioCard).join("")
          : `<p class="loading">Belum ada data.</p>`;
        batasi(gridEl, 6, label[kunci]);
        tombolSaring.forEach(t => t.setAttribute("aria-pressed", String(t.dataset.saring === kunci)));
      };

      tombolSaring.forEach(t => {
        t.textContent += ` (${kelompok[t.dataset.saring].length})`;
        t.addEventListener("click", () => tampil(t.dataset.saring));
      });
      gridEl.addEventListener("click", e => {
        const tombol = e.target.closest("[data-foto]");
        if (tombol) bukaFoto(tertampil[Number(tombol.dataset.foto)]);
      });
      tampil("semua");
    })
    .catch(err => {
      gridEl.innerHTML = `<p class="loading">Gagal memuat portofolio.</p>`;
      console.error("Gagal memuat portofolio:", err);
    });
}

document.querySelectorAll("[data-batas]").forEach(w => batasi(w, Number(w.dataset.batas), w.dataset.label));

document.querySelectorAll('[role="tablist"]').forEach(daftar => {
  const tab = [...daftar.querySelectorAll('[role="tab"]')];
  tab.forEach(t => t.addEventListener("click", () => {
    tab.forEach(x => {
      const aktif = x === t;
      x.setAttribute("aria-selected", String(aktif));
      document.getElementById(x.getAttribute("aria-controls")).hidden = !aktif;
    });
  }));
});

const tautanNav = [...document.querySelectorAll(".nav-links a")];
const bagianNav = tautanNav.map(a => document.querySelector(a.hash));

function tandaiNav() {
  const diDasar = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
  let aktif = bagianNav[0];
  bagianNav.forEach(b => { if (b.getBoundingClientRect().top <= innerHeight * 0.35) aktif = b; });
  if (diDasar) aktif = bagianNav[bagianNav.length - 1];
  tautanNav.forEach(a => a.classList.toggle("aktif", a.hash === "#" + aktif.id));
}

addEventListener("scroll", tandaiNav, { passive: true });
tandaiNav();

loadPublikasi();
loadPortofolio();
