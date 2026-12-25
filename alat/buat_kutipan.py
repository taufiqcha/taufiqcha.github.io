"""Lengkapi kutipan.json dari Crossref untuk tiap DOI di publikasi.csv. Entri tanpa DOI diisi manual dan tidak diubah."""
import csv
import html
import json
import pathlib
import re
import time
import urllib.request

AKAR = pathlib.Path(__file__).resolve().parent.parent
BERKAS = AKAR / "kutipan.json"


def bersih(teks):
    teks = re.sub(r"<[^>]+>", "", teks or "")
    return re.sub(r"\s+", " ", html.unescape(html.unescape(teks))).strip()


def ambil(doi):
    for jeda in (0, 3, 8):
        time.sleep(jeda)
        try:
            with urllib.request.urlopen("https://api.crossref.org/works/" + doi, timeout=20) as r:
                return json.load(r)["message"]
        except Exception as galat:
            pesan = galat
    raise RuntimeError(f"{doi}: {pesan}")


def entri(m):
    artikel = m.get("article-number", "")
    halaman = m.get("page", "").replace("\u2013", "-")
    return {
        "jenis": "jurnal" if m["type"] == "journal-article" else "konferensi",
        "penulis": [[bersih(a.get("given")), bersih(a.get("family"))] for a in m["author"]],
        "judul": bersih(m["title"][0]),
        "wadah": bersih(m["container-title"][0]),
        "tahun": str(m["published"]["date-parts"][0][0]),
        "volume": m.get("volume", ""),
        "nomor": m.get("issue", ""),
        "halaman": "" if halaman == artikel else re.sub(r"\b0+(?=\d)", "", halaman),
        "artikel": artikel,
        "penerbit": bersih(m.get("publisher")),
        "lokasi": (m.get("event") or {}).get("location", ""),
    }


data = json.loads(BERKAS.read_text()) if BERKAS.exists() else {}
with (AKAR / "publikasi.csv").open() as f:
    for baris in csv.DictReader(f):
        doi = baris["DOI"].strip().lower()
        if doi and doi not in data:
            data[doi] = entri(ambil(doi))
            print("ditambah", doi)
            time.sleep(0.4)
BERKAS.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
print(len(data), "entri")
