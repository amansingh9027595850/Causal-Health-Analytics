require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const { bootstrapAdminIfNeeded } = require('../utils/seedData');

(async () => {
  try {
    await connectDB();
    const promoteFlag = process.argv.includes('--promote');
    let res = await bootstrapAdminIfNeeded();

    if (promoteFlag && res.status === 'skipped') {
      const existingAdmin = await User.findOne({ role: 'admin' });
      const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;

      if (!existingAdmin && adminEmail && bootstrapPassword && !bootstrapPassword.startsWith('replace_with_')) {
        const target = await User.findOne({ email: adminEmail });
        if (target) {
          target.role = 'admin';
          target.isVerified = true;
          target.isActive = true;
          target.passwordHash = await bcrypt.hash(bootstrapPassword, 12);
          await target.save();
          res = { status: 'promoted_once', email: target.email, id: target._id };
        }
      }
    }

    console.log('Admin bootstrap result:', res);
    process.exit(0);
  } catch (err) {
    console.error('Admin bootstrap failed:', err.message);
    process.exit(1);
  }
})();
