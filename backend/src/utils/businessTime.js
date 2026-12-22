/**
 * Clock times typed in the ERP ("08:00") are Sri Lankan times. The server can run in another time zone
 * (Vercel runs in UTC), so the zone has to be given when they are turned into a timestamp.
 */
export const BUSINESS_TIME_ZONE = 'Asia/Colombo';
const BUSINESS_UTC_OFFSET = '+05:30';

/** "HH:mm" on the given "YYYY-MM-DD" day */
export const businessTime = (dateStr, time) => new Date(`${dateStr}T${time.slice(0, 5)}:00${BUSINESS_UTC_OFFSET}`);

/**
 * "HH:mm", "YYYY-MM-DDTHH:mm[:ss]" or a full ISO timestamp -> Date, or null when empty / invalid
 */
export const parseClockTime = (value, dateStr) => {
    if (!value) return null;
    let date;
    if (typeof value === 'string' && /^\d{1,2}:\d{2}/.test(value)) {
        date = businessTime(dateStr, value.split(':').slice(0, 2).map((part) => part.padStart(2, '0')).join(':'));
    } else if (typeof value === 'string' && /T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)) {
        date = new Date(`${value}${BUSINESS_UTC_OFFSET}`);
    } else {
        date = new Date(value);
    }
    return Number.isNaN(date.getTime()) ? null : date;
};

/** A check-out earlier than the check-in belongs to the next day (night shift) */
export const afterCheckIn = (checkIn, checkOut) => (
    checkIn && checkOut && checkOut < checkIn ? new Date(checkOut.getTime() + 24 * 60 * 60 * 1000) : checkOut
);

/** HH:MM:SS as seen on a clock in Sri Lanka */
export const formatClockTime = (date) => new Date(date).toLocaleTimeString('en-GB', { timeZone: BUSINESS_TIME_ZONE });
