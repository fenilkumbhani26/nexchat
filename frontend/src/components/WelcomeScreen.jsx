export default function WelcomeScreen({ username }) {
    const tips = [
        "Go to People tab to start a private conversation",
        "Create a group from the Groups tab and add members",
        "Go to People tab to start a private conversation",
        "Create a group from the Groups tab",
        "Hover over a message to react or reply",
        "Click the 📎 icon to share files and images",
        "Press Enter to send a message quickly",
    ];

    return (
        <div className="flex-1 flex flex-col items-center justify-center bg-gray-900 px-6">
            <div className="text-center max-w-md">

                {/* Logo */}
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-700 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl">
                    <span className="text-4xl">💬</span>
                </div>

                {/* Welcome text */}
                <h1 className="text-3xl font-bold text-white mb-2">
                    Welcome back, <span className="text-blue-400">{username}</span>!
                </h1>
                <p className="text-gray-400 text-sm mb-8">
                    Select a room, person, or group to start chatting.
                </p>

                {/* Tips */}
                <div className="bg-gray-800 rounded-2xl p-5 text-left space-y-3">
                    <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-3">
                        Quick Tips
                    </p>
                    {tips.map((tip, i) => (
                        <div key={i} className="flex items-start gap-3">
                            <span className="w-5 h-5 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs flex-shrink-0 mt-0.5">
                                {i + 1}
                            </span>
                            <p className="text-gray-300 text-sm">{tip}</p>
                        </div>
                    ))}
                </div>

                {/* Stats row */}
                <div className="flex gap-4 mt-6">
                    {[
                        { label: 'Public Rooms', value: '5' },
                        { label: 'Features', value: '10+' },
                        { label: 'Real-time', value: '⚡' },
                    ].map((s, i) => (
                        <div key={i} className="flex-1 bg-gray-800 rounded-xl p-3 text-center">
                            <p className="text-white font-bold text-xl">{s.value}</p>
                            <p className="text-gray-500 text-xs">{s.label}</p>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}