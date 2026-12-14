import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

/**
 * Sequelize ORM Models & Associations (Praktikum 4 & 8)
 * Menyelaraskan seluruh 12 entitas database PostgreSQL AyoFitness ke dalam arsitektur MVC/ORM.
 */

export const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  full_name: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  phone: { type: DataTypes.STRING(30), allowNull: true },
  password_hash: { type: DataTypes.TEXT, allowNull: false },
  role: { type: DataTypes.ENUM('member', 'admin'), allowNull: false, defaultValue: 'member' },
  member_code: { type: DataTypes.TEXT, allowNull: true, unique: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  auth_version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
}, {
  tableName: 'users'
});

export const MembershipPlan = sequelize.define('MembershipPlan', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  duration_days: { type: DataTypes.INTEGER, allowNull: false },
  price: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, {
  tableName: 'membership_plans'
});

export const Subscription = sequelize.define('Subscription', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  plan_id: { type: DataTypes.UUID, allowNull: false },
  start_date: { type: DataTypes.DATEONLY, allowNull: false },
  end_date: { type: DataTypes.DATEONLY, allowNull: false },
  status: { type: DataTypes.ENUM('active', 'expired', 'cancelled'), allowNull: false, defaultValue: 'active' },
  created_by: { type: DataTypes.UUID, allowNull: false },
  price_snapshot: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
  idempotency_key: { type: DataTypes.UUID, allowNull: true },
  request_snapshot: { type: DataTypes.TEXT, allowNull: true }
}, {
  tableName: 'subscriptions'
});

export const MembershipPayment = sequelize.define('MembershipPayment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  subscription_id: { type: DataTypes.UUID, allowNull: false },
  plan_id: { type: DataTypes.UUID, allowNull: false },
  member_id: { type: DataTypes.UUID, allowNull: false },
  amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  payment_method: { type: DataTypes.ENUM('cash', 'qris'), allowNull: false },
  transaction_code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  status: { type: DataTypes.ENUM('confirmed', 'cancelled'), allowNull: false, defaultValue: 'confirmed' },
  cancelled_at: { type: DataTypes.DATE, allowNull: true },
  cancellation_reason: { type: DataTypes.TEXT, allowNull: true },
  recorded_by: { type: DataTypes.UUID, allowNull: false }
}, {
  tableName: 'membership_payments'
});

export const Attendance = sequelize.define('Attendance', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  check_in_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  attendance_date: { type: DataTypes.DATEONLY, allowNull: false },
  method: { type: DataTypes.STRING(10), allowNull: true },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'present' },
  recorded_by: { type: DataTypes.UUID, allowNull: false },
  updated_by: { type: DataTypes.UUID, allowNull: true }
}, {
  tableName: 'attendance'
});

export const QrToken = sequelize.define('QrToken', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  token_value: { type: DataTypes.TEXT, allowNull: false, unique: true },
  token_hash: { type: DataTypes.TEXT, allowNull: false, unique: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  expires_at: { type: DataTypes.DATE, allowNull: true },
  created_by: { type: DataTypes.UUID, allowNull: true }
}, {
  tableName: 'qr_tokens',
  updatedAt: false
});

export const Category = sequelize.define('Category', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, {
  tableName: 'categories'
});

export const Product = sequelize.define('Product', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  category_id: { type: DataTypes.UUID, allowNull: false },
  name: { type: DataTypes.STRING(150), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  image_path: { type: DataTypes.TEXT, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, {
  tableName: 'products'
});

export const Sale = sequelize.define('Sale', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  transaction_code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
  member_id: { type: DataTypes.UUID, allowNull: true },
  cashier_admin_id: { type: DataTypes.UUID, allowNull: false },
  transaction_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  total_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  payment_method: { type: DataTypes.ENUM('cash', 'qris'), allowNull: true },
  idempotency_key: { type: DataTypes.UUID, allowNull: true },
  request_snapshot: { type: DataTypes.TEXT, allowNull: true },
  status: { type: DataTypes.ENUM('confirmed', 'cancelled'), allowNull: false, defaultValue: 'confirmed' },
  cancelled_at: { type: DataTypes.DATE, allowNull: true },
  cancellation_reason: { type: DataTypes.TEXT, allowNull: true }
}, {
  tableName: 'sales'
});

export const SaleItem = sequelize.define('SaleItem', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  sale_id: { type: DataTypes.UUID, allowNull: false },
  product_id: { type: DataTypes.UUID, allowNull: false },
  product_name_snapshot: { type: DataTypes.STRING(150), allowNull: false },
  unit_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false }
}, {
  tableName: 'sale_items',
  updatedAt: false
});

export const RefreshToken = sequelize.define('RefreshToken', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  user_id: { type: DataTypes.UUID, allowNull: false },
  token_hash: { type: DataTypes.TEXT, allowNull: false, unique: true },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  revoked_at: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'refresh_tokens',
  updatedAt: false
});

export const PasswordReset = sequelize.define('PasswordReset', {
  user_id: { type: DataTypes.UUID, primaryKey: true },
  code_hash: { type: DataTypes.TEXT, allowNull: false },
  expires_at: { type: DataTypes.DATE, allowNull: false },
  requested_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  consumed_at: { type: DataTypes.DATE, allowNull: true }
}, {
  tableName: 'password_resets',
  timestamps: false
});

// ==================== ASSOCIATIONS (RELASI) ====================

// User <-> Subscription (1:N)
User.hasMany(Subscription, { foreignKey: 'user_id', as: 'subscriptions' });
Subscription.belongsTo(User, { foreignKey: 'user_id', as: 'member' });
Subscription.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

// MembershipPlan <-> Subscription (1:N)
MembershipPlan.hasMany(Subscription, { foreignKey: 'plan_id', as: 'subscriptions' });
Subscription.belongsTo(MembershipPlan, { foreignKey: 'plan_id', as: 'plan' });

// Subscription <-> MembershipPayment (1:N)
Subscription.hasMany(MembershipPayment, { foreignKey: 'subscription_id', as: 'payments' });
MembershipPayment.belongsTo(Subscription, { foreignKey: 'subscription_id', as: 'subscription' });
MembershipPayment.belongsTo(MembershipPlan, { foreignKey: 'plan_id', as: 'plan' });
MembershipPayment.belongsTo(User, { foreignKey: 'member_id', as: 'member' });
MembershipPayment.belongsTo(User, { foreignKey: 'recorded_by', as: 'recorder' });

// User <-> Attendance (1:N)
User.hasMany(Attendance, { foreignKey: 'user_id', as: 'attendances' });
Attendance.belongsTo(User, { foreignKey: 'user_id', as: 'member' });
Attendance.belongsTo(User, { foreignKey: 'recorded_by', as: 'recorder' });
Attendance.belongsTo(User, { foreignKey: 'updated_by', as: 'updater' });

// User <-> QrToken (1:N)
User.hasMany(QrToken, { foreignKey: 'created_by', as: 'qrTokens' });
QrToken.belongsTo(User, { foreignKey: 'created_by', as: 'owner' });

// Category <-> Product (1:N)
Category.hasMany(Product, { foreignKey: 'category_id', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });

// Sale <-> SaleItem <-> Product (N:M via SaleItem)
Sale.hasMany(SaleItem, { foreignKey: 'sale_id', as: 'items' });
SaleItem.belongsTo(Sale, { foreignKey: 'sale_id', as: 'sale' });
Product.hasMany(SaleItem, { foreignKey: 'product_id', as: 'saleItems' });
SaleItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Sale.belongsToMany(Product, { through: SaleItem, foreignKey: 'sale_id', otherKey: 'product_id', as: 'products' });
Product.belongsToMany(Sale, { through: SaleItem, foreignKey: 'product_id', otherKey: 'sale_id', as: 'sales' });

// User <-> Sale (1:N)
User.hasMany(Sale, { foreignKey: 'member_id', as: 'purchases' });
Sale.belongsTo(User, { foreignKey: 'member_id', as: 'member' });
Sale.belongsTo(User, { foreignKey: 'cashier_admin_id', as: 'cashier' });

// User <-> RefreshToken (1:N) & PasswordReset (1:1)
User.hasMany(RefreshToken, { foreignKey: 'user_id', as: 'refreshTokens' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
User.hasOne(PasswordReset, { foreignKey: 'user_id', as: 'passwordReset' });
PasswordReset.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

export { sequelize };
export default {
  sequelize,
  User,
  MembershipPlan,
  Subscription,
  MembershipPayment,
  Attendance,
  QrToken,
  Category,
  Product,
  Sale,
  SaleItem,
  RefreshToken,
  PasswordReset
};
