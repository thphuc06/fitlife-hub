import { useMemo } from 'react';
import { formatDayMonth, relativeDay, weekdayShort, formatLongDate } from '../lib/format.js';

/**
 * Chọn ngày rồi chọn giờ từ danh sách suất trống do usp_XemSuatTrong trả về.
 * Không có suất nào do frontend tự tạo. Ô chạm tối thiểu 44 px.
 */
export function SlotPicker({ slots, today, value, onChange }) {
  const byDate = useMemo(() => {
    const map = new Map();
    for (const slot of slots) {
      if (!map.has(slot.date)) map.set(slot.date, []);
      map.get(slot.date).push(slot);
    }
    return map;
  }, [slots]);

  const dates = [...byDate.keys()];
  const activeDate = value?.date && byDate.has(value.date) ? value.date : null;
  const times = activeDate ? byDate.get(activeDate) : [];

  return (
    <div className="slots">
      <fieldset className="slots__group">
        <legend className="label">Ngày còn suất trống</legend>
        <div className="slots__dates" role="radiogroup" aria-label="Chọn ngày tập">
          {dates.map((date) => {
            const selected = date === activeDate;
            return (
              <button
                key={date}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`datechip ${selected ? 'is-selected' : ''}`}
                onClick={() => onChange({ date, slot: null })}
                aria-label={`${formatLongDate(date)}, ${byDate.get(date).length} suất`}
              >
                <span className="datechip__dow">{relativeDay(date, today) ?? weekdayShort(date)}</span>
                <span className="datechip__day numeric">{formatDayMonth(date)}</span>
                <span className="datechip__count">{byDate.get(date).length} suất</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="slots__group">
        <legend className="label">{activeDate ? `Giờ tập ngày ${formatLongDate(activeDate)}` : 'Giờ tập'}</legend>
        {activeDate ? (
          <div className="slots__times" role="radiogroup" aria-label="Chọn giờ tập">
            {times.map((slot) => {
              const selected = value?.slot?.startTime === slot.startTime && value?.slot?.date === slot.date;
              return (
                <button
                  key={`${slot.date}-${slot.startTime}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={`timechip ${selected ? 'is-selected' : ''}`}
                  onClick={() => onChange({ date: activeDate, slot })}
                >
                  <span className="numeric">{slot.startTime}</span>
                  <span className="timechip__end">đến {slot.endTime}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="supporting">Chọn một ngày để xem các khung giờ còn trống.</p>
        )}
      </fieldset>
    </div>
  );
}
