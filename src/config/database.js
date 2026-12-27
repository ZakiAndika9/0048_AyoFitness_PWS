import 'dotenv/config';
import { Sequelize } from 'sequelize';

const databaseUrl = process.env.DATABASE_URL;

const isLocal = !databaseUrl
  || databaseUrl.includes('localhost')
  || databaseUrl.includes('127.0.0.1')
  || databaseUrl.includes('sslmode=disable');

export const sequelize = new Sequelize(
  databaseUrl || 'postgresql://postgres:postgres@localhost:5432/AyoFitness',
  {
    dialect: 'postgres',
    logging: false,
    timezone: '+07:00',
    dialectOptions: isLocal
      ? {}
      : {
          ssl: {
            require: true,
            rejectUnauthorized: false
          }
        },
    define: {
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    },
    pool: {
      max: 15,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
);

export async function testSequelizeConnection() {
  await sequelize.authenticate();
  return true;
}
