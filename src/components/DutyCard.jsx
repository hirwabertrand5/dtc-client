export default function DutyCard({ label, type }) {
  const color = type === 'Conflict' ? '#ef4444' : '#2563eb';
  return (
    <div style={{
      background: '#eef2ff',
      border: `1px solid ${color}`,
      color: '#111',
      borderRadius: 8,
      padding: '8px 10px',
      fontSize: 12,
      lineHeight: 1.35,
      whiteSpace: 'pre-line',
      maxWidth: 180,
      boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
    }}>
      {label}
    </div>
  );
}