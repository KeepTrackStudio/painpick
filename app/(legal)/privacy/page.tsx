import type { Metadata } from 'next';
import Link from 'next/link';

const CONTACT_EMAIL = 'oyc2902@gmail.com';
const EFFECTIVE_DATE = '2026년 12월 16일';

export const metadata: Metadata = {
  title: '개인정보처리방침',
  description:
    'PainPick KR이 어떤 정보를 다루고, 어떻게 보관하며, 이용자가 어떤 권리를 갖는지 안내합니다.',
  alternates: { canonical: '/privacy' },
  robots: { index: true, follow: true },
};

const headingClass = 'mt-8 text-base font-bold text-[#191817]';
const bodyClass = 'mt-2 text-sm leading-relaxed text-[#45423A]';
const listClass = 'mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#45423A]';
const linkClass = 'font-semibold text-[#A03A17] underline underline-offset-2';

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#A03A17]">
        개인정보처리방침
      </p>
      <h1 className="mt-2 text-[1.75rem] font-bold tracking-tight text-[#191817] sm:text-[2rem]">
        개인정보처리방침
      </h1>
      <p className="mt-2 text-[13px] text-[#6E6A5E]">시행일 {EFFECTIVE_DATE}</p>

      <div className="mt-8">
        <p className={bodyClass}>
          KeepTrackStudio(이하 “운영자”)가 제공하는 PainPick KR(이하 “서비스”)은 이용자의 개인정보를 소중히
          다룹니다. 이 방침은 서비스가 어떤 정보를 다루고, 어떻게 보관하며, 이용자가 어떤 권리를 갖는지
          설명합니다.
        </p>

        <h2 className={headingClass}>1. 수집하는 정보</h2>
        <ul className={listClass}>
          <li>
            <strong className="text-[#191817]">Google 로그인 정보</strong> — 이용자가 Google 로그인을 선택하면
            이메일 주소, 이름, 프로필 사진, Google 계정 식별자가 전달됩니다. 이 정보는 찜 목록 동기화와
            Pro 멤버십 상태 확인에만 사용합니다.
          </li>
          <li>
            <strong className="text-[#191817]">이용자가 만든 데이터</strong> — 찜 목록(북마크), Pro 업그레이드
            신청 시 입력한 입금자명, 뉴스레터 구독 이메일이 포함됩니다.
          </li>
          <li>
            <strong className="text-[#191817]">자동으로 수집되는 정보</strong> — 서비스 개선을 위해 방문 페이지,
            유입 경로, 기기·브라우저 종류, 대략적인 지역, 접속 기록 같은 정보가 수집될 수 있습니다. 이 정보는
            개인을 식별하지 않는 형태로 집계됩니다.
          </li>
          <li>
            <strong className="text-[#191817]">공개 게시글 정보</strong> — 서비스는 온라인 커뮤니티 등에 공개된
            불편 사례 글의 제목·요약·원문 링크를 수집해 정리합니다. 운영자는 비공개 정보나 로그인해야 볼 수 있는
            정보를 수집하지 않습니다.
          </li>
        </ul>

        <h2 className={headingClass}>2. 로그인하지 않아도 이용할 수 있습니다</h2>
        <p className={bodyClass}>
          찜 목록은 로그인하지 않으면 이용자의 브라우저 저장소(localStorage)에만 저장됩니다. Google Login을
          선택한 경우에만 찜 목록이 계정에 동기화되며, 로그아웃하면 기기 외에는 다시 수집하지 않습니다.
        </p>

        <h2 className={headingClass}>3. 쿠키와 광고</h2>
        <p className={bodyClass}>
          서비스는 화면 설정 유지와 통계를 위해 브라우저 저장소와 쿠키를 사용할 수 있습니다. 또한 서비스에는
          Google AdSense 등 제3자 광고와 제휴 링크가 게재될 수 있으며, 광고 사업자는 이용자의 관심에 맞는 광고를
          표시하기 위해 쿠키를 사용할 수 있습니다.
        </p>
        <ul className={listClass}>
          <li>
            Google은 광고 게재를 위해 서비스 및 다른 웹사이트 방문 기록을 활용할 수 있습니다. 자세한 내용과 거부
            방법은{' '}
            <a
              href="https://policies.google.com/technologies/ads"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Google 광고 정책
            </a>
            에서 확인할 수 있습니다.
          </li>
          <li>
            이용자는{' '}
            <a
              href="https://adssettings.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className={linkClass}
            >
              Google 광고 설정
            </a>
            에서 맞춤 광고를 끌 수 있으며, 브라우저 설정에서 쿠키를 차단할 수도 있습니다. 다만 쿠키를 차단하면
            일부 기능이 제한될 수 있습니다.
          </li>
          <li>
            서비스에는 제휴 링크가 포함될 수 있으며, 이용자가 이를 통해 외부 서비스에 가입하면 운영자가 일정한
            수수료를 받을 수 있습니다. 제휴 여부는 해당 영역에 “광고” 또는 파트너 이름으로 표시합니다.
          </li>
        </ul>

        <h2 className={headingClass}>4. 보관 기간</h2>
        <ul className={listClass}>
          <li>계정 정보와 찜 목록은 회원 탈퇴 또는 삭제 요청 시까지 보관합니다.</li>
          <li>뉴스레터 구독 정보는 수신 거부 또는 삭제 요청 시까지 보관합니다.</li>
          <li>
            Pro 업그레이드 신청 기록(이메일, 입금자명, 이용 기간)은 정산과 문의 처리를 위해 이용 종료 후 1년
            이내에 삭제하며, 법령에서 보관을 요구하는 경우에는 해당 기간 동안 보관합니다.
          </li>
          <li>문의 이메일은 처리 완료 후 1년 이내에 삭제합니다.</li>
        </ul>

        <h2 className={headingClass}>5. 제3자 제공과 처리 위탁</h2>
        <p className={bodyClass}>
          운영자는 이용자의 개인정보를 판매하거나 제3자에게 제공하지 않습니다. 다만 서비스 운영에 필요한 범위에서
          아래 서비스를 이용하며, 이 과정에서 기술적인 정보가 각 사업자의 정책에 따라 처리될 수 있습니다.
        </p>
        <ul className={listClass}>
          <li>호스팅: Vercel</li>
          <li>데이터 저장과 로그인 인증: Supabase</li>
          <li>Google 로그인, 광고: Google</li>
          <li>제휴 링크: Make 등 제휴 파트너</li>
        </ul>

        <h2 className={headingClass}>6. 이용자의 권리</h2>
        <p className={bodyClass}>
          이용자는 언제든지 브라우저 저장소와 쿠키를 삭제할 수 있고, 광고 설정을 바꿀 수 있습니다. 서비스가
          보관하는 정보에 대한 열람·정정·삭제를 원하거나, 공개 게시글에서 비롯된 내용의 삭제를 원하면 아래
          연락처로 요청해 주세요. 확인 후 지체 없이 처리합니다.
        </p>

        <h2 className={headingClass}>7. 아동의 개인정보</h2>
        <p className={bodyClass}>
          서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 아동의 개인정보를 의도적으로 수집하지 않습니다.
        </p>

        <h2 className={headingClass}>8. 방침의 변경</h2>
        <p className={bodyClass}>
          내용이 바뀌면 이 페이지에 변경 사항과 시행일을 표시합니다. 중요한 변경이 있는 경우에는 서비스 화면에
          따로 안내합니다.
        </p>

        <h2 className={headingClass}>9. 문의처</h2>
        <p className={bodyClass}>
          개인정보 관련 문의:{' '}
          <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
            {CONTACT_EMAIL}
          </a>
          <br />
          운영: KeepTrackStudio (
          <a
            href="https://keeptrackstudio.github.io/"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            keeptrackstudio.github.io
          </a>
          )
        </p>

        <p className="mt-10 text-[12px] text-[#6E6A5E]">
          <Link href="/terms" className="underline underline-offset-2 hover:text-[#191817]">
            이용약관 보기
          </Link>
        </p>
      </div>
    </div>
  );
}
