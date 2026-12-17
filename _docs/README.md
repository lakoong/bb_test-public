# 개발 및 자료 안내

[사용 설명](../README.md) · [비상업용 라이선스](../LICENSE)

## 실행과 검증

Node.js 22.12 이상과 npm으로 실행한다. 진도나 파일 가져오기 형식을 변경할 때는 기존 기록을 직접 덮어쓰지 않고 호환성을 확인한다.

```powershell
npm ci
npm run dev
```

실사용 파일은 `npm run build`로 만들고 `npm start`로 실행한다. 사설망에서 4173 포트를 사용하며 `HOST=127.0.0.1`로 제한하면 PC에서만 열린다. 서버는 시작할 때 dist의 정적 파일을 메모리에 읽으므로 새로 빌드한 뒤에는 재시작한다. 장치 연결용 QR은 이 PC의 /connect에서만 만든다. 데이터 저장 API는 없다. 내장 서버는 1KB를 넘는 텍스트를 시작할 때 한 번 압축해 gzip 지원 요청에 제공한다. 파일명에 해시가 들어간 빌드 자산은 재사용하고 HTML과 서비스 워커는 매번 다시 확인한다.

브라우저 테스트에는 Playwright의 Chromium과 WebKit이 필요하다. 테스트용 서버는 이 PC의 4193, 4194 포트에서 실행한다.

```powershell
npx playwright install chromium webkit
npm run verify
```

`verify`는 Vitest, TypeScript, 배포 빌드, Playwright 순서로 진행한다. 웹킷은 아이폰과 아이패드 크기, 크로미엄은 갤럭시 크기로 설정했다. 실제 기기의 키보드, 홈 화면 추가, 네트워크와 전원 관리 동작은 기기별 확인이 필요하다.

## 구성과 변경 지점

- React 화면은 src/main.tsx에서 해시 경로로 연결한다. Overview는 학습 요약과 설정, Written은 필기와 복습, Practice는 실기를 담당한다.
- src/study.ts에서 채점, 날짜 집계와 복습 간격을 관리한다. 오늘의 문제는 새 문제와 복습 대상 문항을 섞는다. 틀리면 당일, 연속 정답이면 1·3·7·14·30일 후부터 복습 대상으로 삼는다. 모의고사 성적은 종목별로 최근 100회를 저장하고 10회를 표시한다.
- src/storage.ts는 구버전과 새 백업의 구조, 종목별 ID, 선택지, 완료 상태, 세트와 집계의 일치 여부를 검사한다. src/store.tsx에서 같은 주소의 localStorage 키 `oven-note:v2`를 우선 읽는다. 키가 없을 때만 `oven-note:v1`을 확인한다. 이전 원본을 유지하고 검증에 실패하면 자동 저장을 중단한다. 가져오기는 두 종목을 검증하고 저장에 성공한 후 화면을 교체한다.
- 종목별로 필기 세트와 복습 세트가 각각 하나 있다. 두 세트가 같은 문제를 채점해도 풀이 차수와 버전으로 답을 구분한다. 모의고사는 제출과 시간 만료에만 채점하며 늦게 돌아와도 만료 시각을 쓴다.
- 날짜별로 횟수, 오답 문항 ID별 횟수·마지막 오답·문항 버전, 실기 품목 ID별 완료 횟수를 저장한다. 구버전에서 가져온 오답과 실기는 합계에만 더한다. 문제 본문과 사진은 백업에 넣지 않는다. 별도 서버 저장소나 학습 시간 수집은 없다.
- src/data/의 문항 배열은 ID·참고 자료 키·유형·질문·정답·오답 세 개·해설 순서다. ID는 고정하고 보기 순서는 퀴즈를 시작할 때 정한다. src/catalog.ts에서 자료 유형과 기출 연도·회차, 검토일, 참고 자료, 문항 버전을 연결한다. 답의 의미가 바뀌면 버전을 올리고 이전 필드는 src/data/revisions.ts에 보관한다. 구버전의 문제·보기·해설 200개는 ID 순서대로 SHA-256을 검사한다.
- src/data/practical.ts와 formulas.ts의 실기 ID는 2026년 공개 파일 순서다. 공개문제의 재료 중량과 비율을 별도로 보존한다. 계량 시 두 값으로 역산한 수치가 다를 수 있으므로 표기값을 사용한다. 공정과 계량 체크는 순번으로 저장하므로 순서 변경 시 데이터 이전이 필요하다. src/data/guidance.ts에 공통 안내와 초기 계량 대상 행 수를 둔다. 401행 중 18개 과제의 58행은 별도 계량이다. 타르트와 소시지빵은 휴지 중 계량을 명시한 과제이고, 다른 과제의 구체적인 후속 시점은 연습 예시다.
- scripts/offline.mjs는 빌드된 파일 목록과 해시로 오프라인 캐시를 구성한다. 실기 이미지와 마스코트는 AI로 생성한 학습용 예시이며 공식 시험 자료가 아니다. 글꼴은 [Pretendard](../public/pretendard-license.txt)를 사용한다.

## 학습 자료의 근거

한국산업인력공단 큐넷 [제과기능사](https://www.q-net.or.kr/crf005.do?id=crf00503s02&jmCd=7892&jmInfoDivCcd=B0)와 [제빵기능사](https://www.q-net.or.kr/crf005.do?gId=&gSite=Q&id=crf00503s02&jmCd=7893) 종목 정보를 참고했다. 새 필기 360문제와 해설은 AI로 작성한 연습문제이며 기출 연도와 회차는 모두 비워 두었다. [연도별 자료와 문항 배분](../_reference/written.md)에 선정 근거를 정리했다. pastryNext.ts, breadNext.ts, safetyNext.ts, calculations.ts의 종목별 101~280번은 새 학습에 사용한다. pastry.ts와 bread.ts의 1~100번은 기존 세트·복습·기록 조회에만 쓴다. 문항별 링크는 개념과 계산법을 확인할 참고 자료다. 문제 원문을 제공하는 기출 출처로 사용하지 않는다.

- 재료 특성과 제조 과정은 [BCcampus 제과 재료 교재](https://opentextbc.ca/ingredients/), [King Arthur 제빵 자료](https://www.kingarthurbaking.com/pro/reference)와 [케이크 반죽법](https://www.kingarthurbaking.com/blog/2017/04/28/cake-mixing-methods)을 참고했다.
- 위생은 [식약처 자료](https://www.mfds.go.kr/brd/m_768/view.do?seq=3684)와 [식품 및 축산물 안전관리인증기준](https://www.mfds.go.kr/brd/m_211/view.do?seq=14987)을 참고했다.
- 작업 시간, 계량 시간, 배합표 및 지정 조건은 2026년 7월 10일에 공지한 [제과 실기](https://www.q-net.or.kr/cst006.do?artlSeq=5250954&brdId=Q006&code=1204&id=cst00602)와 [제빵 실기](https://www.q-net.or.kr/cst006.do?artlSeq=5250955&brdId=Q006&code=1204&id=cst00602) 공개문제의 두 ZIP 파일과 변경 안내를 근거로 한다. 공정 안내와 팁은 학습용 요약이다. 연도가 바뀌면 새 공지와 시험장별 지시를 확인한다.
