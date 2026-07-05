const admin = require('firebase-admin');
const fs = require('fs');

if (!fs.existsSync('./serviceAccountKey.json')) {
  console.error('serviceAccountKey.json not found. Download it from Firebase Console > Project Settings > Service accounts.');
  process.exit(1);
}

const serviceAccount = require('./serviceAccountKey.json');
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Usage: node set-admin.js <uid|email>');
    process.exit(1);
  }

  let uid = arg;

  try {
    if (arg.includes('@')) {
      const user = await admin.auth().getUserByEmail(arg);
      uid = user.uid;
      console.log(`Found user by email: ${arg} -> uid=${uid}`);
    }

    await admin.auth().setCustomUserClaims(uid, { admin: true });
    console.log(`Set custom claim {admin:true} for uid=${uid}`);
    process.exit(0);
  } catch (err) {
    console.error('Error setting custom claim:', err.message || err);
    process.exit(1);
  }
}

main();
