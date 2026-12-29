// Жора: the same drawing is cropped for the wordmark and the receipt.
export function Giraffe({ portrait = false }: { portrait?: boolean }) {
  return (
    <svg data-giraffe="" viewBox={portrait ? "6 4 269 223" : "0 0 310 338"}
      role={portrait ? undefined : "img"} aria-label={portrait ? undefined : "Жираф Жора в круглых очках"}
      aria-hidden={portrait || undefined} preserveAspectRatio="xMidYMax meet" fill="none"
      stroke="#222037" strokeWidth={portrait ? 7 : 4.5} strokeLinecap="round" strokeLinejoin="round">
      {!portrait && <>
        <path fill="#a84e33" d="M182 173q29-13 34 14 29-8 22 22 31-4 23 25 30 1 16 28 34 7 11 31 32 12 7 34l9 23h-73Z" />
        <path fill="#ffb72c" d="M133 174Q188 242 179 353H298Q273 220 193 152Z" />
        <path fill="#ffe38f" stroke="none" d="M148 192q41 52 33 151h28q1-101-61-151" />
        <g fill="#a95031" stroke="none">
          <path d="M239 215q13 13 22 35l-23 4-13-19Z" />
          <path d="m214 269 22-4 12 17-11 20-20-4-10-14Z" />
          <path d="m266 287 11-2 14 46-22-1-12-22Z" />
          <path d="m193 331 22-18 17 10 5 24h-42Z" />
        </g>
        <path fill="#11bfa1" d="M236 226q40-32 62-2-26 7-51 14 35 1 51 24-37 11-66-24Z" />
        <path fill="#16d9b5" d="M151 209q50 7 77-29l20 38-52 40-30-13Z" />
        <path stroke="#fff6d8" strokeWidth="6" d="m173 235 21 9 39-29" />
        <path fill="#222037" d="M24 221q3 19 18 21-16 4-18 22-4-18-19-22 16-3 19-21Z" />
        <path stroke="#fff" strokeWidth="6" d="M264 28v25m-13-12h25M75 266v18m-9-9h18" />
      </>}
      <g transform="rotate(-10 139 126)">
        <path fill="#ffb72c" d="m97 78-7-47 15-3 15 45m40-4 13-45 15 5-6 55" />
        <g fill="#a95031"><circle cx="96" cy="30" r="14"/><circle cx="182" cy="26" r="14"/></g>
        <path fill="#ffc039" d="M90 95C40 108 25 75 20 48q48-8 75 36m86 9q28-54 81-40-7 54-75 56Z" />
        <path stroke="none" fill="#f88256" d="M76 90Q44 90 35 61q22 1 41 29m127 3q18-28 43-27-15 28-43 27" />
        <path fill="#ffc039" d="M67 125C63 84 78 54 135 51c50-3 77 19 76 64l-1 35q2 53-73 54-85 0-73-58Z" />
        <path fill="#ab4f31" d="M115 58Q100 36 118 26l12 15q-2-19 18-21-3 12 3 21l13-10q6 28-25 34" />
        <path fill="#af5031" stroke="none" d="m77 84 9-14 17-6 10 14-14 11Zm97-23 18 7 9 14-18 6-14-10Z" />
        <path strokeWidth="6" d="M84 91q9-9 21-6m56-3q11-5 24 5" />
        <g fill="#ff9669" stroke="none"><ellipse cx="79" cy="149" rx="17" ry="10"/><ellipse cx="195" cy="147" rx="17" ry="10"/></g>
        <g fill="#fffbe9" strokeWidth="8"><circle cx="93" cy="122" r="33"/><circle cx="176" cy="120" r="33"/><path fill="none" d="M126 119q8-10 17 0m-83-8-10-4m159 1 12-6"/></g>
        <g stroke="none" fill="#222037"><ellipse cx="85" cy="124" rx="12" ry="17"/><ellipse cx="167" cy="122" rx="12" ry="17"/></g>
        <g fill="white" stroke="none"><circle cx="81" cy="117" r="4"/><circle cx="163" cy="115" r="4"/></g>
        <path fill="#ffdfa8" d="M64 182c0-23 23-38 70-38q69 0 69 37c0 25-32 39-70 39-45 0-69-15-69-38Z" />
        <g fill="#452735" stroke="none"><ellipse cx="108" cy="169" rx="5" ry="8" transform="rotate(-25 108 169)"/><ellipse cx="157" cy="169" rx="5" ry="8" transform="rotate(25 157 169)"/></g>
        <path d="M111 191q23 21 47-3m-2-3 6 6" />
        <path stroke="#ce8343" strokeWidth="5" strokeDasharray=".5 9" d="M78 182l15 3m82-3 14-5" />
      </g>
    </svg>
  );
}
