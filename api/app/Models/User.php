<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    public const ADMIN = 'admin';
    public const PUNONG_BARANGAY = 'punong_barangay';
    public const TREASURER = 'treasurer';
    public const CUSTODIAN = 'custodian';
    public const AUDITOR = 'auditor';

    public const ROLES = [
        self::ADMIN => 'Administrator',
        self::PUNONG_BARANGAY => 'Punong Barangay',
        self::TREASURER => 'Treasurer',
        self::CUSTODIAN => 'Custodian',
        self::AUDITOR => 'Auditor',
    ];

    protected $fillable = ['name', 'email', 'password', 'role', 'position_title', 'is_active'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'is_active' => 'boolean', 'email_verified_at' => 'datetime'];
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    /** Cash advances this user is accountable for. */
    public function allocations(): HasMany
    {
        return $this->hasMany(Allocation::class, 'custodian_id');
    }

    public function createdProjects(): HasMany
    {
        return $this->hasMany(Project::class, 'created_by');
    }

    public function recordedTransactions(): HasMany
    {
        return $this->hasMany(Transaction::class, 'recorded_by');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }
}
