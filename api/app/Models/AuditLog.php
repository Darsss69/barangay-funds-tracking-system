<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use LogicException;

/** Append-only: rows can be created but never changed or deleted. */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['user_id', 'action', 'subject_type', 'subject_id', 'old_values', 'new_values', 'ip_address'];

    protected function casts(): array
    {
        return ['old_values' => 'array', 'new_values' => 'array', 'created_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Audit logs cannot be changed.'));
        static::deleting(fn () => throw new LogicException('Audit logs cannot be deleted.'));
    }

    /** Write one history row for the signed-in user. */
    public static function record(string $action, ?Model $subject = null, ?array $old = null, ?array $new = null, ?int $userId = null): self
    {
        return static::create([
            'user_id' => $userId ?? auth()->id(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'old_values' => self::plain($old),
            'new_values' => self::plain($new),
            'ip_address' => request()?->ip(),
        ]);
    }

    /** Store dates as readable local values ("2026-12-20", "2026-11-30 09:15:00") instead of UTC ISO strings. */
    private static function plain(?array $values): ?array
    {
        if ($values === null) {
            return null;
        }

        return array_map(function ($v) {
            if ($v instanceof \DateTimeInterface) {
                $local = \Illuminate\Support\Carbon::instance($v)->setTimezone(config('app.timezone'));

                return $local->format('H:i:s') === '00:00:00' ? $local->toDateString() : $local->toDateTimeString();
            }

            return is_array($v) ? self::plain($v) : $v;
        }, $values);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subject(): MorphTo
    {
        return $this->morphTo();
    }
}
