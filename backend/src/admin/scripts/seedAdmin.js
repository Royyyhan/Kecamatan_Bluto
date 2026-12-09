const readline = require('readline');
const bcrypt = require('bcrypt');
require('../../config/env');
const { pool, testDatabaseConnection } = require('../../config/database');

function ask(rl, question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

async function run() {
  await testDatabaseConnection();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    const nik = process.env.ADMIN_NIK || (await ask(rl, 'Masukkan NIK Admin (16 digit): '));
    const nama = process.env.ADMIN_NAMA || (await ask(rl, 'Masukkan Nama Lengkap Admin: '));
    const noHp = process.env.ADMIN_NO_HP || (await ask(rl, 'Masukkan Nomor HP Aktif Admin: '));
    const alamat = process.env.ADMIN_ALAMAT || (await ask(rl, 'Masukkan Alamat Admin: '));
    const password = process.env.ADMIN_PASSWORD || (await ask(rl, 'Masukkan Password Admin (min 6 karakter): '));

    if (!/^\d{16}$/.test(nik)) {
      throw new Error('NIK harus tepat 16 digit angka.');
    }
    if (!nama || nama.length < 3) {
      throw new Error('Nama admin minimal 3 karakter.');
    }
    if (!password || password.length < 6) {
      throw new Error('Password admin minimal 6 karakter.');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [existing] = await pool.execute('SELECT id FROM pengguna WHERE nik = ? LIMIT 1', [nik]);
    if (existing.length > 0) {
      await pool.execute(
        `UPDATE pengguna SET nama = ?, no_hp = ?, alamat = ?, kata_sandi_hash = ?, peran = 'admin', status = 'active' WHERE id = ?`,
        [nama, noHp || '081200000000', alamat || 'Kantor Balai DesaDigital', passwordHash, existing[0].id]
      );
      console.log(`[SeedAdmin] Akun admin dengan NIK tersebut diperbarui (ID: ${existing[0].id}).`);
    } else {
      const [result] = await pool.execute(
        `INSERT INTO pengguna (nik, nama, no_hp, kata_sandi_hash, peran, alamat, status)
         VALUES (?, ?, ?, ?, 'admin', ?, 'active')`,
        [nik, nama, noHp || '081200000000', passwordHash, alamat || 'Kantor Balai DesaDigital']
      );
      console.log(`[SeedAdmin] Akun admin baru berhasil dibuat (ID: ${result.insertId}).`);
    }
  } finally {
    rl.close();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('[SeedAdmin] Gagal:', err.message);
  process.exit(1);
});

