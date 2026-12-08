const app = require('./app');
const config = require('./config/env');
const { testDatabaseConnection, ensureNotificationsTable, ensureSuratUrgencyColumn, ensureSuratGeneratedDocumentColumn } = require('./config/database');

async function startServer() {
  try {
    await testDatabaseConnection();
    await ensureNotificationsTable();
    await ensureSuratUrgencyColumn();
    await ensureSuratGeneratedDocumentColumn();
    console.log(`[Database] Koneksi MySQL (${config.db.database}) berhasil.`);

    app.listen(config.port, () => {
      console.log(`[Server] Backend DesaDigital berjalan di http://localhost:${config.port}`);
    });
  } catch (err) {
    console.error('[Server] Gagal terhubung ke MySQL:', err.message);
    process.exit(1);
  }
}

startServer();

