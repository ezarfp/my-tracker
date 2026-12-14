function openPdfKeuanganModal() {
  const select = document.getElementById('pdfBulanSelect');
  if (!select) return;
  const months = new Set([getTodayDateStr().slice(0, 7)]);
  dataKeuangan.forEach(tx => months.add(normalizeDateStr(tx.tanggal).slice(0, 7)));

  const sorted = Array.from(months).sort().reverse();
  select.innerHTML = sorted.map(m => `<option value="${m}">${m}</option>`).join('');
  document.getElementById('modal-pdf-keuangan').classList.remove('hidden');
  refreshIconsSafe();
}

function prosesExportKeuanganPDF(e) {
  e.preventDefault();
  if (!window.jspdf) {
    showToast('Library PDF belum termuat.');
    return;
  }
  const periode = document.getElementById('pdfBulanSelect').value;
  const rowsData = dataKeuangan
    .filter(tx => normalizeDateStr(tx.tanggal).startsWith(periode))
    .sort((a, b) => normalizeDateStr(a.tanggal).localeCompare(normalizeDateStr(b.tanggal)));

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.setFont(undefined, 'bold');
  doc.text('LAPORAN ARUS KAS & KEUANGAN', 14, 18);

  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.text(`Pemilik: ${userProfile.nama} | Periode: ${periode}`, 14, 25);

  let totalIn = 0, totalOut = 0;
  const body = rowsData.map(tx => {
    const nom = Number(tx.nominal) || 0;
    if (tx.jenis === 'Pemasukan') totalIn += nom;
    else totalOut += nom;
    return [
      normalizeDateStr(tx.tanggal),
      tx.jenis,
      tx.akun,
      tx.kategori,
      tx.catatan || '-',
      'Rp ' + nom.toLocaleString('id-ID')
    ];
  });

  doc.autoTable({
    startY: 32,
    head: [['Tanggal', 'Jenis', 'Akun', 'Kategori', 'Catatan', 'Nominal']],
    body: body.length ? body : [['-', '-', '-', '-', 'Tidak ada transaksi', 'Rp 0']],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 8 }
  });

  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFont(undefined, 'bold');
  doc.text(`Total Pemasukan : Rp ${totalIn.toLocaleString('id-ID')}`, 14, finalY);
  doc.text(`Total Pengeluaran: Rp ${totalOut.toLocaleString('id-ID')}`, 14, finalY + 6);
  doc.text(`Selisih Bersih    : Rp ${(totalIn - totalOut).toLocaleString('id-ID')}`, 14, finalY + 12);

  doc.save(`Laporan_Keuangan_${periode}.pdf`);
  closeModal('modal-pdf-keuangan');
  showToast('Invoice Keuangan PDF diunduh!');
}

function exportJadwalPDF() {
  if (!window.jspdf) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(15);
  doc.setFont(undefined, 'bold');
  doc.text('JADWAL PERKULIAHAN & PRESENSI', 14, 18);

  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.text(`${userProfile.nama} • ${userProfile.universitas} (${userProfile.kelas})`, 14, 25);

  const dayRank = { Senin: 1, Selasa: 2, Rabu: 3, Kamis: 4, Jumat: 5, Sabtu: 6 };
  const sorted = [...dataJadwal].sort((a, b) => (dayRank[a.hari] || 9) - (dayRank[b.hari] || 9) || normalizeTimeStr(a.mulai).localeCompare(normalizeTimeStr(b.mulai)));

  doc.autoTable({
    startY: 32,
    head: [['Hari', 'Jam', 'Kode', 'Mata Kuliah', 'Dosen', 'Ruang', 'Hadir']],
    body: sorted.map(j => [
      j.hari,
      `${j.mulai}-${j.selesai}`,
      j.kode,
      j.matkul,
      j.dosen,
      j.ruangan,
      `${j.hadir}/${j.total_pertemuan}`
    ]),
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 8 }
  });

  doc.save(`Jadwal_Kuliah_${userProfile.kelas || 'Ezar'}.pdf`);
  showToast('Jadwal Kuliah PDF diunduh!');
}

function exportTranskripPDF() {
  if (!window.jspdf) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  doc.setFontSize(15);
  doc.setFont(undefined, 'bold');
  doc.text('SIMULASI TRANSKRIP NILAI & IPK', 14, 18);

  doc.setFontSize(10);
  doc.setFont(undefined, 'normal');
  doc.text(`${userProfile.nama} • ${userProfile.jurusan} (${userProfile.kelas})`, 14, 25);

  let totalSks = 0, totalMutu = 0;
  const sorted = [...dataNilai].sort((a, b) => (Number(a.semester) || 1) - (Number(b.semester) || 1));

  const body = sorted.map(n => {
    const akhir = (n.nilai_tugas * n.bobot_tugas / 100) + (n.nilai_uts * n.bobot_uts / 100) + (n.nilai_uas * n.bobot_uas / 100);
    const { huruf, mutu } = skorKeIndeks(akhir);
    totalSks += n.sks;
    totalMutu += mutu * n.sks;
    return [
      `Smt ${n.semester || 1}`,
      n.matkul,
      n.sks,
      n.nilai_tugas,
      n.nilai_uts,
      n.nilai_uas,
      akhir.toFixed(1),
      huruf
    ];
  });

  doc.autoTable({
    startY: 32,
    head: [['Smt', 'Mata Kuliah', 'SKS', 'Tugas', 'UTS', 'UAS', 'Akhir', 'Indeks']],
    body: body.length ? body : [['-', 'Belum ada data nilai', '-', '-', '-', '-', '-', '-']],
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229] },
    styles: { fontSize: 8 }
  });

  const ipk = totalSks > 0 ? (totalMutu / totalSks).toFixed(2) : '0.00';
  const finalY = doc.lastAutoTable.finalY + 10;
  doc.setFont(undefined, 'bold');
  doc.text(`Total SKS Tempuh : ${totalSks} SKS`, 14, finalY);
  doc.text(`IPK Kumulatif    : ${ipk}`, 14, finalY + 6);

  doc.save(`Transkrip_IPK_${userProfile.nama.replace(/\s+/g, '_')}.pdf`);
  showToast('Transkrip PDF diunduh!');
}