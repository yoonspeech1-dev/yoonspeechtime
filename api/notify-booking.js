const { Resend } = require('resend');

const ADMIN_EMAIL = 'yoon_speech@naver.com';
const ADMIN_URL = 'https://yoonspeechtime.vercel.app';

const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { reservation } = req.body;
  if (!reservation || !reservation.customerName) {
    return res.status(400).json({ error: '필수 정보가 누락되었습니다.' });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: '이메일 설정이 완료되지 않았습니다.' });
  }

  const resend = new Resend(apiKey);

  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const scheduleLines = (reservation.schedules || []).map((s, i) => {
    const date = new Date(s.date + 'T00:00:00');
    return escapeHtml(`${i + 1}회 ${s.date}(${days[date.getDay()]}) ${s.time}`);
  }).join('<br/>');

  const rows = [
    ['이름', reservation.customerName],
    ['연락처', reservation.customerPhone],
    ['이메일', reservation.customerEmail],
    ['기업', reservation.customerCompany],
    ['직무', reservation.customerPosition],
    ['과정', reservation.courseName],
    ['금액', reservation.price ? Number(reservation.price).toLocaleString('ko-KR') + '원' : ''],
    ['진행방식', reservation.consultMethod],
  ].map(([label, value]) => [label, value ? escapeHtml(value) : value])
    .concat([['일정', scheduleLines]])
    .map(([label, value]) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#888;white-space:nowrap;vertical-align:top;">${label}</td><td style="padding:4px 0;">${value || '-'}</td></tr>`
  ).join('');

  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#333;line-height:1.6;">
      <p><b>${escapeHtml(reservation.customerName)}</b>님이 예약신청했습니다. 승인해주세요.</p>
      <table style="border-collapse:collapse;">${rows}</table>
      <p style="margin-top:20px;"><a href="${ADMIN_URL}">관리자 페이지 열기</a></p>
    </div>
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: '윤스피치 <yoonsoyoon@yoonspeechtime.com>',
      to: [ADMIN_EMAIL],
      subject: `[윤스피치 예약접수] ${reservation.customerName}님 예약신청`,
      html,
    });

    if (error) {
      console.error('관리자 알림 발송 실패:', error);
      return res.status(500).json({ error: '알림 발송 실패', detail: error.message });
    }

    return res.status(200).json({ success: true, id: data && data.id });
  } catch (e) {
    console.error('관리자 알림 발송 실패:', e);
    return res.status(500).json({ error: '알림 발송 실패', detail: e.message });
  }
};
