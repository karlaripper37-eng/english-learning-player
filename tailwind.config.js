export default {
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                ink: "#101828",
                slate: "#475467",
                mist: "#98a2b3",
                paper: "#f8fafc",
                accent: "#1d4ed8",
                accentSoft: "#dbeafe",
                panel: "#ffffff",
                line: "#e4e7ec",
            },
            fontFamily: {
                sans: ["'IBM Plex Sans'", "'PingFang SC'", "'Hiragino Sans GB'", "sans-serif"],
            },
            boxShadow: {
                soft: "0 20px 50px rgba(15, 23, 42, 0.08)",
            },
        },
    },
    plugins: [],
};
