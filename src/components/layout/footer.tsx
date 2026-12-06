import React from "react";

export function Footer() {
  return (
    <footer className="no-print border-t border-[#E2E8F0] bg-white px-4 py-4 lg:px-6">
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
        <p>© FIXORA. All rights reserved.</p>
        <p>
          Developed by{" "}
          <a
            href="https://r7-online.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline"
          >
            R7
          </a>
        </p>
      </div>
    </footer>
  );
}
