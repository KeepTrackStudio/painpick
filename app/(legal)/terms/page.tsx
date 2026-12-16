import type { Metadata } from 'next';
import Link from 'next/link';

const CONTACT_EMAIL = 'oyc2902@gmail.com';
const REFUND_URL =
  'https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047';
const EFFECTIVE_DATE = '2026년 12월 16일';

export const metadata: Metadata = {
  title: '이용약관',
  description:
    'PainPick KR 이용약관입니다. 서비스 내용, 정보의 성격, 유료 이용, 책임의 범위에 관한 내용을 안내합니다.',
  alternates: { canonical: '/terms' },
  robots: { index: true, follow: true },
};

const headingClass = 'mt-8 text-base font-bold text-[#191817]';
const bodyClass = 'mt-2 text-sm leading-relaxed text-[#45423A]';
const listClass = 'mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#45423A]';
const linkClass = 'font-semibold text-[#A03A17] underline underline-offset-2';

export default function TermsPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-12 sm:py-16">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-[#A03A17]">
        이용약관
      </p>
      <h1 className="mt-2 text-[1.75rem] font-bold tracking-tight text-[#191817] sm:text-[2rem]">
        이용약관
      </h1>
      <p className="mt-2 text-[13px] text-[#6E6A5E]">시행일 {EFFECTIVE_DATE}</p>

      <div className="mt-8">
        <h2 className={headingClass}>제1조 (목적)</h2>
        <p className={bodyClass}>
          이 약관은 KeepTrackStudio(이하 “운영자”)가 제공하는 PainPick KR(이하 “서비스”)의 이용 조건과 절차,
          운영자와 이용자의 권리·의무를 정하는 것을 목적으로 합니다.
        </p>

        <h2 className={headingClass}>제2조 (서비스의 내용)</h2>
        <p className={bodyClass}>
          서비스는 한국 시장의 온라인 커뮤니티 등에 공개된 불편 사례를 수집·분류해 문제 그룹과 아이템으로
          정리하고, 요약·인사이트·아이디어 프롬프트·블로그 콘텐츠를 제공하는 도구입니다.
        </p>
        <ul className={listClass}>
          <li>서비스는 별도의 설치 없이 이용할 수 있으며, 일부 기능은 Google 로그인이 필요합니다.</li>
          <li>운영자는 서비스의 기능을 변경하거나 추가할 수 있습니다.</li>
          <li>무료 기능과 유료(Pro) 기능의 범위는 서비스 화면에 표시된 내용을 따릅니다.</li>
        </ul>

        <h2 className={headingClass}>제3조 (정보의 성격)</h2>
        <p className={bodyClass}>
          서비스가 보여 주는 데이터, 요약, 프롬프트, 블로그 글은 공개된 자료를 바탕으로 한{' '}
          <strong className="text-[#191817]">참고 정보</strong>입니다. 사업성, 수익성, 법률·세무·투자에 관한
          전문적인 조언을 대신하지 않습니다.
        </p>
        <ul className={listClass}>
          <li>요약과 분류는 자동화된 방식으로 만들어지므로 원문과 다르거나 부정확할 수 있습니다.</li>
          <li>중요한 결정을 내리기 전에 원문 링크와 추가 자료로 직접 확인해 주세요.</li>
          <li>운영자는 서비스 정보를 그대로 활용해 발생한 손해에 책임지지 않습니다.</li>
        </ul>

        <h2 className={headingClass}>제4조 (공개 게시글의 인용)</h2>
        <p className={bodyClass}>
          서비스는 온라인에 공개된 게시글의 제목, 요약, 원문 링크를 인용합니다. 원문 게시글의 권리는 해당
          작성자에게 있습니다. 작성자 본인이 자신의 글이 서비스에 게재된 것에 대해 삭제를 요청하면 확인 후
          지체 없이 처리합니다.
        </p>

        <h2 className={headingClass}>제5조 (이용자의 책임)</h2>
        <ul className={listClass}>
          <li>이용자는 자신의 계정으로 일어난 활동에 대해 책임을 집니다.</li>
          <li>서비스를 불법적인 목적이나 타인의 권리를 침해하는 목적으로 사용할 수 없습니다.</li>
          <li>서비스 화면을 무단으로 복제·배포하거나 자동화된 방법으로 과도하게 접속해서는 안 됩니다.</li>
        </ul>

        <h2 className={headingClass}>제6조 (유료 이용)</h2>
        <p className={bodyClass}>
          Pro 멤버십은 서비스 화면에 표시된 금액(월 4,900원)을 무통장 입금으로 납부하고 운영자가 입금을 확인하면
          이용할 수 있습니다. 이용 기간은 입금 확인 시점부터 1개월이며, 결제·환불에 관한 사항은{' '}
          <a href={REFUND_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
            환불규정
          </a>
          에 따릅니다.
        </p>

        <h2 className={headingClass}>제7조 (지식재산권)</h2>
        <p className={bodyClass}>
          서비스의 화면, 문구, 코드, 로고 등 운영자가 만든 콘텐츠의 권리는 운영자에게 있습니다. 공개 게시글의
          원문과 그 권리는 해당 작성자에게 있습니다.
        </p>

        <h2 className={headingClass}>제8조 (광고와 제휴 링크)</h2>
        <p className={bodyClass}>
          서비스에는 Google AdSense 등 제3자 광고와 제휴 링크가 게재될 수 있습니다. 광고나 제휴 링크를 통해
          연결된 외부 사이트의 내용과 거래에 대해서는 해당 사업자가 책임지며, 운영자는 이를 보증하지 않습니다.
        </p>

        <h2 className={headingClass}>제9조 (서비스의 변경과 중단)</h2>
        <p className={bodyClass}>
          운영자는 서비스의 전부 또는 일부를 변경하거나 중단할 수 있습니다. 무료로 제공되는 기능은 사전 예고 없이
          조정될 수 있으며, 중단 시 가능한 범위에서 서비스 화면을 통해 안내합니다.
        </p>

        <h2 className={headingClass}>제10조 (책임의 제한)</h2>
        <p className={bodyClass}>
          운영자는 천재지변, 통신 장애, 외부 사이트의 변경, 이용자의 기기·브라우저 환경 등 운영자의 통제를
          벗어난 사유로 발생한 손해에 대해 책임지지 않습니다. 서비스는 “있는 그대로” 제공됩니다.
        </p>

        <h2 className={headingClass}>제11조 (준거법과 분쟁)</h2>
        <p className={bodyClass}>
          이 약관은 대한민국 법률에 따르며, 서비스 이용과 관련한 분쟁은 당사자 간 협의로 해결합니다. 협의가
          어려운 경우에는 관련 법령이 정한 절차에 따릅니다.
        </p>

        <h2 className={headingClass}>제12조 (문의)</h2>
        <p className={bodyClass}>
          서비스 이용에 관한 문의:{' '}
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
          <Link href="/privacy" className="underline underline-offset-2 hover:text-[#191817]">
            개인정보처리방침 보기
          </Link>
        </p>
      </div>
    </div>
  );
}
