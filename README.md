# PELAGOS

[![CI and GitHub Pages](https://github.com/leedonggyu1848/pelagos/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/leedonggyu1848/pelagos/actions/workflows/pages.yml)

**[브라우저에서 시작하기](https://leedonggyu1848.github.io/pelagos/)** · [39가지 행동 찾아보기](./docs/encounters.md) · [63종의 3D 표본 사진](./Pelagos-63.jpg) · [오프라인 버전 받기](https://leedonggyu1848.github.io/pelagos/Pelagos.zip)

캄브리아기의 얕은 바다에서 수심 7,000 m 해구까지 **13개 해역**을 탐험합니다. 고생대 29종과 현대 심해 34종이 해류와 지형에 반응하고, 사냥하고, 다른 생물 곁에 몸을 숨깁니다. 관찰 중인 생물을 직접 조종하거나, 지나간 순간을 멈추고 다른 각도에서 다시 볼 수 있습니다.

[![캄브리아기 바다를 헤엄치는 아노말로카리스의 실제 시뮬레이션 화면](./docs/cambrian.jpg)](https://leedonggyu1848.github.io/pelagos/)

WebGL 2를 지원하는 브라우저에서 하드웨어 가속을 켜고 실행하세요. 인터넷 없이 사용하려면 ZIP 파일을 풀고 `Pelagos.html`을 엽니다. 렌더러와 그림, 글꼴이 모두 들어 있습니다.

## 먼저 볼 장면

그림을 누르면 해당 행동의 전후를 3D로 관찰할 수 있습니다. 시점을 드래그하고 재생 막대를 움직여 보세요.

| 오르도비스기 · 여과 섭식 | 데본기 · 턱판으로 포획 | 석탄기 · 방어 수축 |
| :---: | :---: | :---: |
| [![아이기로카시스가 먹이를 거르는 빗살](./docs/aegirocassis.webp)](https://leedonggyu1848.github.io/pelagos/#zone=ordovician&encounter=aegirocassis&event=filter) | [![둔클레오스테우스의 사냥](./docs/dunkleo.webp)](https://leedonggyu1848.github.io/pelagos/#zone=devonian&encounter=dunkleo&event=capture) | [![위험을 감지하고 팔을 접는 바다나리](./docs/platycrinites.webp)](https://leedonggyu1848.github.io/pelagos/#zone=carboniferous&encounter=platycrinites&event=retract) |
| **900 m · 해파리 사이로 피신** | **3,200 m · 바다돼지에 동승** | **7,000 m · 옆새우 흡입** |
| [![해파리의 팔 사이로 숨는 부유 브로툴라](./docs/brotula.webp)](https://leedonggyu1848.github.io/pelagos/#zone=veil&encounter=brotula&event=shelter) | [![바다돼지에 매달린 어린 왕게](./docs/kingcrab.webp)](https://leedonggyu1848.github.io/pelagos/#zone=fall&encounter=kingcrab&event=ride) | [![옆새우를 빨아들이는 마리아나꼼치](./docs/snailfish.webp)](https://leedonggyu1848.github.io/pelagos/#zone=hadal&encounter=snailfish&event=capture) |

- **지금 일어나는 상호작용**을 보려면 **O → 생태 관찰 → 상호작용 자동 추적**을 누르세요. 최근 90초의 기록에서 한 사건을 선택하면 바다의 시간이 멈추고 다시 보기가 시작됩니다.
- **관심 있는 행동**을 바로 보려면 **이 해역의 대표 행동**을 펼치세요. 기본 환경을 별도로 계산해 실제 발생한 사건을 찾습니다. 현재 바다의 기록과 설정은 유지됩니다. [유리오징어의 먹물](https://leedonggyu1848.github.io/pelagos/#zone=midnight&encounter=glass&event=ink), [먹장어의 매듭](https://leedonggyu1848.github.io/pelagos/#zone=fall&encounter=hagfish&event=scavenge), [나무를 먹는 해구옆새우](https://leedonggyu1848.github.io/pelagos/#zone=hadal&encounter=hirondellea&event=wood)를 추천합니다.
- **물살과 생물의 관계**가 궁금하면 [열수 분출공](https://leedonggyu1848.github.io/pelagos/#zone=vents&observe=riftia)에서 **G**를 눌러 보세요. 빛이 흐름선을 따라 이동하고 빠른 물살은 금빛으로 표시됩니다. 환경 설정에서 해류 세기를 바꿔도 분출공의 상승류와 헤엄친 자리에 남은 물살은 따로 움직입니다.

## 한 번의 사냥 따라가기

[아노말로카리스](https://leedonggyu1848.github.io/pelagos/#encounter=anomalocaris), [심해아귀](https://leedonggyu1848.github.io/pelagos/#encounter=angler), [덤보문어](https://leedonggyu1848.github.io/pelagos/#encounter=dumbo) 링크로 열면 해당 장면을 모의 시간 28초까지 계산하고 그 과정에서 일어난 사냥을 보여줍니다. **Esc**로 다시 보기를 닫으면 그 바다에서 계속 관찰할 수 있습니다.

사냥과 관련된 기록이 여러 개 있으면 재생 막대 위에 사건이 발생한 순서대로 버튼이 나타납니다. 버튼이나 **← →**로 단계를 이동합니다. 좁은 화면에서는 버튼 줄을 옆으로 밀어 볼 수 있습니다. **잔해 섭취**를 선택하면 그 사냥에서 나온 먹이 조각을 실제로 찾아낸 동물을 따라갑니다. 잔해가 가라앉은 위치와 먹힌 시각은 조류와 다른 동물들의 움직임에 따라 달라집니다.

생태 관찰에서 **방어**를 누르면 탈출과 경계 발광, 무리 재합류를 찾을 수 있습니다. **섭식**에서는 먹이 경쟁과 유기물 수집을 관찰할 수 있습니다. CSV의 **사냥 번호**로 같은 사냥을, **먹이 번호**로 같은 먹이 조각에 얽힌 사건을 연결할 수 있습니다. 두 번호는 현재 해역을 다시 시작할 때 초기화됩니다.

기본 설정으로 새로 시작한 [캄브리아기 첫 사냥](https://leedonggyu1848.github.io/pelagos/#encounter=anomalocaris)에서는 아래 순서로 관찰됐습니다. 시간은 장면을 시작한 뒤 흐른 모의 시간입니다.

| 경과 시간 | 관찰 기록 |
| --- | --- |
| 7.23초 | 아노말로카리스가 마렐라를 추적하기 시작했습니다. |
| 7.87초 | 두 앞부속지를 뻗으며 돌진했습니다. |
| 8.47초 | 마렐라를 포획했습니다. |
| 19.67초 | 삼엽충이 가라앉은 32번 먹이 조각을 먹었습니다. |
| 21.60초 | 같은 삼엽충이 33번 조각도 먹었습니다. |

## 도감과 먹이 관계

**/**를 누르고 한글 초성(`ㅁㄹㄹ`), 학명, 행동 또는 수심과 생물 이름(`900 m 오징어`)을 검색하세요. 이름을 누르면 그 생물이 있는 바다로 이동합니다. 옆의 **3D** 버튼은 현재 해역을 유지하며 표본을 엽니다.

생물 정보에서 **사냥감**, **천적**, **은신처**를 눌러 관계를 따라가 보세요. 유리오징어에서 심해새우나 풍선장어로, 어린 왕게에서 바다돼지로 이동할 수 있습니다. 추격이나 동승 관계가 있는 개체를 우선하고, 없으면 가까운 개체를 선택합니다. 왼쪽 화살표로 이전 개체에 돌아갈 수 있습니다.

## 3D 표본실

[63종의 렌더링을 한 장에 모은 표본 사진](./Pelagos-63.jpg)에서 고생대 29종과 현대 심해 34종을 살펴볼 수 있습니다. 생물마다 크기를 조정했으므로 실제 몸길이의 비율과는 다릅니다.

관찰 중 **V**를 누르거나 도감에서 **3D 표본 보기**를 누릅니다. 표본실에 머무는 동안 바다의 시간이 멈춥니다. 생물을 돌려 보고 **Esc**로 닫으면 원래 관찰하던 장면으로 돌아옵니다.

| 조작 | 기능 |
| --- | --- |
| 드래그, 휠, 두 손가락 | 모델 회전과 확대·축소 |
| ←, → | 63종의 표본을 차례로 보기 |
| V | 도감 그림과 실시간 3D 모델 비교. 세로형 휴대폰은 위아래로 배치 |
| D 또는 모델 두 번 누르기 | 앞부속지, 겹눈, 턱판, 빨판 등 종별 특징 확대와 복귀 |
| X | 내부를 구현한 7종에서 단면 전환 |
| L | 표본실의 조명을 낮추거나 복원 |
| Space | 표본 동작 정지와 재생 |
| R, +, − | 기본 시점, 확대, 축소 |
| C | 현재 3D 모델 화면만 PNG로 저장 |

첫 표본인 [아노말로카리스의 비교 화면](https://leedonggyu1848.github.io/pelagos/#compare=anomalocaris)에서 움직임을 멈추고 아랫면으로 돌리면 두 앞부속지 사이에 입이 보입니다. [심해아귀](https://leedonggyu1848.github.io/pelagos/#model=angler)에서는 L을 누른 뒤 천천히 회전해 유인등 주변에 퍼지는 빛을 관찰해 보세요. [덤보문어](https://leedonggyu1848.github.io/pelagos/#model=dumbo)는 D를 누르면 팔 아래의 빨판이 보입니다.

[헬리코프리온의 아래턱](https://leedonggyu1848.github.io/pelagos/#section=helicoprion), [통안어의 눈](https://leedonggyu1848.github.io/pelagos/#section=barreleye), [대왕관벌레의 보호관](https://leedonggyu1848.github.io/pelagos/#section=riftia), [마리아나꼼치의 척추](https://leedonggyu1848.github.io/pelagos/#section=snailfish)를 단면으로 살펴보세요. [7종 전체 목록](./docs/encounters.md)

## 바다 둘러보기

고생대는 캄브리아기부터 페름기까지 여섯 시대로 구성됩니다. 현대 심해는 수심 200, 500, 900, 1,200, 2,100, 3,200, 7,000 m에서 관찰합니다. **[** 또는 **]**로 같은 그룹의 이전·다음 해역으로 이동합니다.

| 하고 싶은 일 | 조작 |
| --- | --- |
| 시점 회전과 확대 | 드래그, 스크롤 또는 두 손가락으로 확대 |
| 현재 개체를 자세히 보기 | 생물이나 이름표를 누른 뒤 ‘이 개체 따라가기’ |
| 다른 생물로 이동 | 생물 도감에서 ‘전체’를 누르고 생물 선택 |
| 물살을 따라가기 | G로 실시간·다시 보기의 흐름선 표시 전환 |
| 직접 움직이기 | 생물 정보의 ‘직접 조종하기’ 또는 P. 바닥에 고정된 동물에는 자극을 줍니다. |
| 조종 중 방향과 속도 변경 | W/S로 상승과 하강, A/D로 회전, Shift로 가속. 화면 드래그나 조이스틱도 사용 가능 |
| 조종 중 먹이 찾기 | E로 먹이 추적 전환. 방향을 직접 바꾸면 추적이 풀립니다. 포획하려면 입이나 포획 기관이 먹잇감에 닿아야 합니다. |
| 관찰 기록과 자동 추적 | O로 생태 관찰 열기. CSV로 현재 분류의 최근 90초 기록 저장 |
| 다시 보기 | 재생 막대로 탐색, 0.25·0.5·1배속, T로 이동 경로 표시 전환, Esc로 돌아가기 |
| 심해의 발광 관찰 | 심해에서 L로 조명을 낮추거나 다시 켜기 |
| 조종 끝내기 | 조종 종료 또는 Esc |
| 먹이 뿌리기 | 먹이 주기, F 또는 빈 물을 두 번 누르기 |
| 시간 조절 | Space로 정지와 재생, 하단 배속 버튼으로 0.25배에서 4배까지 변경 |
| 처음 시점으로 복귀 | R 또는 시점 초기화 |
| 도감과 화면 표시 | B로 도감 열기, H로 조작 화면 숨기기와 복원 |
| 장면 캡처 | 카메라 버튼 또는 C로 조작 화면을 제외한 PNG 저장 |

오른쪽 위의 슬라이더 버튼으로 조명과 해류를 조절하고 포식 행동을 끄거나 켤 수 있습니다. 화면이 끊기면 고해상도 렌더링을 꺼 보세요. 소리는 처음에 꺼져 있습니다.

## 시뮬레이션의 범위

생물과 가까운 지형은 Three.js의 입체 메시입니다. 몸통의 휨과 유영엽, 턱, 다리, 촉수의 움직임을 정점 셰이더로 계산합니다. 원거리 풍경은 카메라 방향에 맞춰 투영한 배경 원화입니다. 수면, 부유물, 발광, 열수 분출 효과는 실시간으로 렌더링합니다. 물소리는 브라우저에서 합성합니다.

생물의 윤곽과 관절은 종마다 다른 입체 구조로 만들었습니다. 도감 원화의 일부에서 피부와 껍데기의 미세한 색 변화를 추출해 표면에 입히고, 비늘, 겹눈, 반투명한 막, 갑각과 발광기의 광택과 색은 보는 방향과 조명에 따라 계산합니다. 64개 방향에서 빛이 얼마나 가려지는지 미리 계산한 값에 실제 움직임에 따른 그림자를 더합니다. 화면에서 작게 보이는 생물의 삼각형 수는 자동으로 줄입니다. 표본실과 카메라가 따라가는 개체는 원래의 정밀한 모델을 사용합니다.

생물은 초당 30번 갱신됩니다. 사냥은 시야, 거리, 지구력, 포만감의 영향을 받습니다. 포식자는 먹잇감이 바위 뒤로 사라지면 마지막으로 보인 방향을 잠시 탐색합니다. 주변 무리는 거리에 따라 시차를 두고 흩어집니다. 위험이 멀어진 뒤에는 위협이 있던 위치를 잠시 기억하면서 시야 안의 동료에게 다시 접근합니다.

입과 앞부속지의 위치는 모델의 회전과 관절 움직임에 맞춰 계산합니다. 포획 판정에는 종별로 다른 근사 범위를 사용합니다. 덤보문어는 팔 아래쪽을 덮고, 심해아귀는 미끼가 흔들리는 위치로 먹잇감을 유인합니다. 같은 순간에 여러 개체가 한 조각에 닿으면 직전 위치와 현재 위치로 먼저 닿은 개체를 정합니다. 먹이 한 조각은 한 번만 먹을 수 있습니다.

관찰하거나 조종하는 개체도 잡힐 수 있습니다. 포획으로 줄어든 개체 수는 모의 시간 19~48초 뒤 구역 바깥에서 다른 개체가 들어오면서 회복됩니다. 새 개체는 기록에서 다른 번호를 받습니다. 개체군과 관찰 기록은 장면을 바꾸거나 다시 시작하면 초기화됩니다. 다시 보기 중에는 현재 생태계의 시간이 멈춥니다.

환경 설정에서는 혼합 먹이, 플랑크톤, 유기물, 잔해를 선택하고 뿌린 먹이를 누가 먹었는지 확인할 수 있습니다. 해류, 포식 행동, 낮과 밤 자동 전환도 조절할 수 있습니다. 1배속에서 4분이 하루입니다. 수심 1,200 m 이상에서는 자연광이 시각을 바꿔도 증가하지 않습니다. 분출공의 상승류와 헤엄치는 생물이 만든 물살은 배경 해류를 꺼도 작동합니다.

관찰 화면의 포획과 탈출은 장면 시작부터 누적되며 그래프에는 최근 60초의 추격·회피 개체 수가 표시됩니다. 비슷한 사건이 연이어 일어나면 목록에 대표 장면을 표시합니다. CSV에는 선택한 분류의 세부 기록과 당시의 포만감, 지구력, 해류 세기도 포함됩니다. 수치는 비교를 위한 모의 값입니다.

교육과 체험을 위해 여러 서식지와 생물군을 합친 가상 환경입니다. 생물의 크기 비율, 색상, 고생물의 외형과 움직임, 종 사이의 먹이 관계와 장면별 수온은 관찰을 위해 단순화하거나 추정한 설정입니다. 수심과 지질 시대는 장면의 대표값입니다.

고래 사체의 연조직과 뼛속 영양분은 각각 줄어듭니다. 해구의 침목에서 떨어지는 나뭇조각에도 한도가 있습니다. 해저에서는 지형과 퇴적물, 해류가 먹이의 이동을 바꿉니다. 움직임과 관계를 정한 근거, 관찰과 추정의 범위는 [해역별 관찰 노트](./docs/field.md)에 정리했습니다.

## 참고 자료와 원화

- [로열 온타리오 박물관의 아노말로카리스](https://burgess-shale.rom.on.ca/fossils/anomalocaris-canadensis/)와 [오파비니아](https://burgess-shale.rom.on.ca/fossils/opabinia-regalis/)
- [오픈 유니버시티의 오르도비스기 바다](https://www.open.edu/openlearn/mod/oucontent/view.php?id=2259&section=2)와 [런던 자연사박물관의 고대 어류](https://www.nhm.ac.uk/discover/prehistoric-fish-timeline.html)
- [NOAA의 수심과 빛](https://oceanexplorer.noaa.gov/ocean-fact/light-distributed/) 및 [열수 분출공](https://oceanexplorer.noaa.gov/ocean-fact/seeps-vents/)
- MBARI의 [심해아귀](https://www.mbari.org/animal/deep-sea-anglerfish/), [붉은배빗해파리](https://www.mbari.org/animal/bloody-belly-comb-jelly/), [아톨라해파리](https://www.mbari.org/animal/deep-sea-crown-jelly/), [흡혈오징어](https://www.mbari.org/animal/vampire-squid/)
- [우즈홀 해양연구소의 일주 수직 이동](https://twilightzone.whoi.edu/explore-the-otz/migration/)과 [런던 자연사박물관의 대왕등각류](https://www.nhm.ac.uk/discover/giant-isopods-curious-crustaceans-on-the-ocean-floor.html)
- 내장 imagegen으로 제작한 [원화 파일과 생성 프롬프트](./ART.md)

## GitHub Pages 배포

[GitHub Actions](https://github.com/leedonggyu1848/pelagos/actions/workflows/pages.yml)는 `main`으로 보내는 풀 리퀘스트와 `main`에 올라온 커밋을 빌드합니다. 모델과 생태계 검사, 해역별 모의 시간 10분 연속 실행, Chrome에서의 3D 렌더링과 사냥 다시 보기, 모바일 표본실 검사를 거칩니다.

풀 리퀘스트의 검사가 통과하면 Actions 실행 페이지에 `Pelagos-offline`을 14일 동안 보관합니다. GitHub에 로그인해 압축 파일을 내려받고 `Pelagos.html`을 열면 병합 전에 검토할 수 있습니다.

`main`의 검사가 통과하면 오프라인 실행 파일을 `Pelagos.zip`으로 묶어 웹 버전과 함께 배포합니다. 이어서 공개 주소에서 내려받은 첫 페이지가 검사한 빌드와 일치하는지 확인합니다. Actions 탭에서 `main`으로 직접 실행해 다시 배포할 수도 있습니다.

빌드한 다음 `npm run test:pages`를 실행하면 로컬에서 `/pelagos/` 경로를 검사합니다. 배포된 사이트는 `npm run test:pages -- https://leedonggyu1848.github.io/pelagos/`로 검사할 수 있습니다.

## 개발 및 검증

Node.js 22.19와 Chrome을 사용했습니다. 소스에서 다시 빌드할 때는 아래 명령을 실행합니다.

```sh
npm ci
npm run build
npm test
```

`npm run dev`로 로컬 개발 서버를 열 수 있습니다. 빌드 결과물은 정적 웹 배포용 `dist/` 폴더와 단독 실행용 `Pelagos.html`입니다. 빌드는 변경된 모델의 음영을 계산하고 `public/visibility.bin`을 갱신합니다. 모델링 중에는 `npm run bake`로 이 과정만 실행하고 브라우저를 새로고침할 수 있습니다.

`npm test`는 모델의 좌표·색인·거리별 정밀도와 음영, 먹이 관계, 생태계의 장시간 동작, 오프라인 실행, 조작과 다시 보기, 도감, 표본실, 터치와 화면 크기를 확인합니다. 브라우저 테스트는 마지막으로 빌드한 파일을 사용합니다.

- `npm run test:study`로 표본실만 검사합니다. `CLOSE=1 node tools/study.mjs /tmp/pelagos-views`는 각 종의 전체 모습과 확대 장면도 저장합니다.
- 전체 모습을 저장한 뒤 `node tools/plate.mjs /tmp/pelagos-views`로 63종의 표본 사진을 다시 만들 수 있습니다.
- `npm run test:soak -- 60 /tmp/pelagos-run`으로 13개 해역을 각 60초 동안 4배속으로 실행하고 프레임 간격, 관찰 기록, WebGL 오류를 점검합니다.
- `npm run test:continuity`는 13개 해역을 각각 모의 시간 10분씩 실행해 개체 수, 같은 먹이의 중복 섭취, 포획과 잔해의 연결, 재합류 거리 및 다시 보기 기록을 검사합니다.
- 개발 서버가 5173번 포트에 열려 있으면 `node tools/specimens.mjs /tmp/pelagos-art dumbo angler`로 지정한 생물의 원화와 렌더링을 비교할 수 있습니다.
- `node tools/illustrations.mjs`로 첫 화면과 행동 사진 6장을 다시 캡처합니다.
- `npm run profile`로 첫 화면 리소스 크기, 렌더링과 프레임 간격을 측정합니다. [측정 방법과 결과](./docs/performance.md)

### 기본 설정에서의 연속 실행 결과

아래 수치는 `npm run test:continuity`로 확인했습니다. 각 해역의 기본 초기 조건에서 시작해 사용자 조작 없이 시간을 진행했습니다. 마지막 열은 포획에서 생긴 잔해 중 나중에 다른 생물이 먹은 조각 수입니다. 포획 한 번에 여러 조각이 생길 수 있습니다.

| 해역 | 모의 시간 | 포획 | 탈출 | 먹이 섭취 | 무리 재합류 | 잔해 섭취 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 캄브리아기 | 10분 | 29 | 44 | 536 | 139 | 33 |
| 오르도비스기 | 10분 | 9 | 43 | 544 | 229 | 7 |
| 실루리아기 | 10분 | 11 | 9 | 499 | 71 | 23 |
| 데본기 | 10분 | 33 | 122 | 521 | 384 | 15 |
| 석탄기 | 10분 | 28 | 26 | 574 | 262 | 19 |
| 페름기 | 10분 | 23 | 7 | 587 | 0 | 0 |
| 빛의 경계 | 10분 | 9 | 29 | 534 | 119 | 0 |
| 중층 수역 | 10분 | 20 | 12 | 633 | 82 | 4 |
| 중층 하부 | 10분 | 40 | 53 | 608 | 90 | 3 |
| 점심해층 | 10분 | 38 | 104 | 631 | 94 | 9 |
| 심해저 | 10분 | 11 | 10 | 418 | 0 | 14 |
| 고래의 무덤 | 10분 | 14 | 31 | 617 | 0 | 17 |
| 초심해 해구 | 10분 | 31 | 33 | 735 | 0 | 30 |
| 합계 | 130분 | 296 | 523 | 7437 | 1470 | 174 |
