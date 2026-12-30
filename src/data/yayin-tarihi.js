export const istanbulGunu = (an = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(an);
export const yayindakiler = (yazilar, { taslak = false, an = new Date() } = {}) => (taslak ? yazilar : yazilar.filter((y) => !y.tarih || y.tarih <= istanbulGunu(an)));
