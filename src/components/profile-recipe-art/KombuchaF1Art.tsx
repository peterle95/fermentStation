function recipeObject(ingredient: string) {
  switch (ingredient.trim().toLowerCase()) {
    case "sugar":
      return (
        <>
          <ellipse cx="32" cy="53" rx="24" ry="5" fill="#80612b" opacity=".16" />
          <path d="m23 16 16-9q1-.5 2 0l16 9-16 9Z" fill="#fffef9" />
          <path d="m23 16 18 9v18l-18-9Z" fill="#f3e8cd" />
          <path d="m41 25 16-9v17q0 1-1 2l-15 8Z" fill="#d9cba9" />
          <path d="m7 32 19-10q1-.5 2 0l19 10-19 10Z" fill="#fffdf3" />
          <path d="m7 32 21 10v17L9 50q-2-1-2-3Z" fill="#f3e8cd" />
          <path d="m28 42 19-10v16q0 1-2 2l-17 9Z" fill="#d9cba9" />
          <path d="m10 33 18 9 16-9" fill="none" stroke="#fffef9" strokeLinecap="round" />
          <g fill="#bba879" opacity=".65">
            <circle cx="14" cy="40" r=".9" />
            <circle cx="21" cy="46" r="1" />
            <circle cx="15" cy="47" r=".7" />
            <circle cx="37" cy="16" r=".9" />
            <circle cx="45" cy="19" r=".7" />
            <circle cx="51" cy="29" r="1" />
          </g>
        </>
      );
    case "tea":
      return (
        <>
          <ellipse cx="33" cy="54" rx="21" ry="4" fill="#325721" opacity=".14" />
          <path d="M29 49C8 49 6 31 10 18c18 0 28 11 19 31Z" fill="#426d35" />
          <path d="M10 18c10 2 19 13 19 31C8 49 6 31 10 18Z" fill="#60863e" />
          <path d="M28 49C20 24 35 9 55 7c5 22-4 40-27 42Z" fill="#6d973e" />
          <path d="M28 49C20 24 35 9 55 7L28 49Z" fill="#93b85a" />
          <path d="M31 34c2-9 7-14 14-18" fill="none" stroke="#c3d793" strokeWidth="2" strokeLinecap="round" />
          <path d="m24 56 26-40M30 43l-1-12m7 4 11-2M25 47 14 26" fill="none" stroke="#315d32" strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "starter liquid":
      return (
        <>
          <ellipse cx="32" cy="56" rx="19" ry="4" fill="#66421c" opacity=".16" />
          <path d="M23 10h18v12l6 7q2 2 2 6v15q0 7-17 7t-17-7V35q0-4 2-6l6-7Z" fill="#fff4d8" stroke="#a56a31" strokeWidth="1.5" />
          <path d="M18 34h28v15q0 5-14 5t-14-5Z" fill="#b9692c" />
          <path d="M18 34h22v15q-6 4-18 2-4-1-4-3Z" fill="#df9a48" />
          <ellipse cx="32" cy="34" rx="14" ry="3" fill="#f2bc68" />
          <rect x="21" y="6" width="22" height="9" rx="3" fill="#ae7848" />
          <path d="M25 9h14M21 31v15" fill="none" stroke="#fff3d4" strokeWidth="2.5" strokeLinecap="round" opacity=".85" />
          <path d="M29 44a2 2 0 1 0 4 0 2 2 0 0 0-4 0Zm8-4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0Z" fill="#ffefbc" />
        </>
      );
    case "water volume":
      return (
        <>
          <ellipse cx="31" cy="55" rx="24" ry="4" fill="#376478" opacity=".16" />
          <path d="M42 24h7q8 0 8 8t-9 11h-8v-5h7q5-1 5-6 0-3-4-3h-6Z" fill="#86b6c4" />
          <path d="M7 16h40l-4 34q-1 6-14 6t-14-6l-4-28Z" fill="#e2f5f6" stroke="#699da9" strokeWidth="1.5" />
          <path d="M13 31h31l-2 18q-1 5-13 5t-12-5Z" fill="#87cbdc" />
          <path d="M36 31h8l-2 18q-1 4-13 5 5-2 6-7Z" fill="#5ca9bf" />
          <ellipse cx="29" cy="31" rx="15" ry="3" fill="#b4e4eb" />
          <path d="M7 16c5-6 34-7 40 0-4 5-34 5-40 0Z" fill="#f7ffff" stroke="#699da9" strokeWidth="1.5" />
          <path d="m18 24 3 21" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".85" />
        </>
      );
    default:
      return (
        <>
          <ellipse cx="32" cy="54" rx="25" ry="5" fill="#876434" opacity=".2" />
          <path d="M32 27C29 14 36 7 47 6c2 11-3 19-15 21Z" fill="#83a556" />
          <path d="M32 27C21 29 15 23 14 14c11-2 18 3 18 13Z" fill="#537948" />
          <path d="m30 30 12-18m-12 15-10-9" fill="none" stroke="#395f39" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 35h48c-3 13-9 20-24 20S11 48 8 35Z" fill="#be844c" />
          <path d="M8 35h38c-2 11-7 17-17 20C16 54 11 47 8 35Z" fill="#e2b078" />
          <ellipse cx="32" cy="35" rx="24" ry="8" fill="#f7dfb4" />
          <ellipse cx="32" cy="35" rx="20" ry="5" fill="#b96e32" />
          <path d="M17 35c4-3 17-4 25-2 5 2-1 4-8 4-8 1-15 0-17-2Z" fill="#f6cd8e" />
          <path d="M17 44q4 5 11 6" fill="none" stroke="#f8d7a1" strokeWidth="2" strokeLinecap="round" />
        </>
      );
  }
}

export default function KombuchaF1Art({ ingredient }: { ingredient: string }) {
  return (
    <svg className="profile-recipe-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {recipeObject(ingredient)}
    </svg>
  );
}
