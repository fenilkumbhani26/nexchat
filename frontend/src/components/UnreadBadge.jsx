export default function UnreadBadge({ count }) {
    if (!count || count === 0) return null;
    return (
        <span className="ml-auto bg-blue-600 text-white text-xs font-bold rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
            {count > 99 ? '99+' : count}
        </span>
    );
}