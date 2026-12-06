export default function KombuchaF2Art({ ingredient }: { ingredient: string }) {
  const name = ingredient.trim().toLowerCase();

  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {name === "fruit juice" ? (
        <g>
          <ellipse cx="31" cy="55" rx="22" ry="4" fill="#79433e" opacity=".16" />
          <path d="M43 23h5c13 0 12 20-5 21" fill="none" stroke="#ad7779" strokeWidth="6" />
          <path d="M45 22h3c6 0 9 4 9 8" fill="none" stroke="#fff1ea" strokeWidth="2" strokeLinecap="round" />
          <path d="m9 15 8 11v22q0 7 14 7t14-7V15Z" fill="#ffebe4" stroke="#a56c72" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M19 31h24v16q0 6-12 6t-12-6Z" fill="#c94c67" />
          <path d="M36 33h7v14q0 5-10 6 3-4 3-20Z" fill="#a73257" />
          <ellipse cx="31" cy="31" rx="12" ry="3" fill="#f58892" />
          <ellipse cx="27" cy="15" rx="18" ry="5" fill="#fff5ec" stroke="#a56c72" strokeWidth="1.5" />
          <path d="M22 26v17q0 3 2 4" fill="none" stroke="#fff8f1" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : name === "kombucha volume" ? (
        <g>
          <ellipse cx="32" cy="56" rx="20" ry="4" fill="#784824" opacity=".17" />
          <path d="M26 10h12v10c0 6 9 8 9 15v16q0 6-15 6t-15-6V35c0-7 9-9 9-15Z" fill="#a45827" stroke="#754126" strokeWidth="1.5" />
          <path d="M28 15h7v8c0 5 7 8 7 13v13q0 4-12 4-9 0-9-4V36c0-6 7-9 7-13Z" fill="#d88a37" />
          <path d="M19 36q13 4 26 0v11q-13 5-26 0Z" fill="#f5d69c" />
          <path d="M39 38q3-1 6-2v11q-3 1-6 2Z" fill="#daaa67" />
          <rect x="24" y="6" width="16" height="8" rx="2" fill="#547d72" stroke="#365d55" strokeWidth="1.5" />
          <path d="M27 8h10M23 33v10" fill="none" stroke="#fff3cd" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <ellipse cx="29" cy="55" rx="21" ry="4" fill="#325c54" opacity=".16" />
          <path d="M22 17h12v9c0 5 8 7 8 13v12q0 5-14 5t-14-5V39c0-6 8-8 8-13Z" fill="#589988" stroke="#326557" strokeWidth="1.5" />
          <path d="M33 25c1 6 7 9 7 15v10q0 4-11 4 5-3 5-8v-8c0-5-3-7-3-13Z" fill="#3c796c" />
          <path d="M19 48v-9q0-5 5-8M24 18h8" fill="none" stroke="#cdece1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M21 19h14" fill="none" stroke="#326557" strokeWidth="2" strokeLinecap="round" />
          <g fill="#fff4cc" stroke="#a77434" strokeWidth="1.5">
            <circle cx="40" cy="13" r="3" />
            <circle cx="51" cy="22" r="5" />
            <circle cx="50" cy="8" r="2" />
          </g>
          <path d="M11 18v8m-4-4h8" fill="none" stroke="#a77434" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
