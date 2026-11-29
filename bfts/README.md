# Barangay Funds Tracking System (React + Laravel + MySQL)

## 1. Backend
composer create-project laravel/laravel api && cd api
php artisan install:api
# Copy from ../backend into the same folders of the Laravel project:
#   app/Models/*, app/Http/Controllers/*, routes/api.php,
#   database/migrations/*, database/seeders/BarangaySeeder.php
# .env: DB_CONNECTION=mysql, DB_DATABASE=barangay_funds, DB_USERNAME, DB_PASSWORD
# (create the empty database "barangay_funds" in phpMyAdmin first)
php artisan migrate
php artisan db:seed --class=BarangaySeeder
php artisan serve        # http://127.0.0.1:8000

## 2. Frontend
cd frontend && npm install && npm run dev    # http://localhost:5173 (proxies /api to Laravel)

## API
GET /api/dashboard | GET,POST /api/funds | PUT,DELETE /api/funds/{id}
GET,POST /api/transactions | DELETE /api/transactions/{id}
