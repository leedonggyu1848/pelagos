# Pelagos 구조와 기능 확장 방법

생물이 먹이를 잡을 때 무슨 일이 일어나는지는 생태계에서 결정합니다. 화면은 생태계의 현재 상태나 녹화한 상태를 읽습니다. 같은 사냥을 다른 각도로 다시 봐도 포획 결과와 다음 바다의 난수 순서는 유지됩니다.

## 실행 흐름

| 영역 | 진입점 | 맡은 일 |
| --- | --- | --- |
| 앱 | [main.js](../src/main.js), [engine.js](../src/engine.js) | 입력과 주소를 읽고 Ocean에서 시간, 해역, 시점과 재생 상태를 조정합니다. |
| 종과 해역 | [data.js](../src/data.js), [fauna](../src/fauna/) | 종별 먹이, 속도, 형태, 해역 목록과 기준 배치를 연결합니다. |
| 개체군 | [range.js](../src/ecology/range.js), [population.js](../src/ecology/population.js) | 관찰 범위, 해역별 먹이터와 목표 개체 수에 맞춰 생물을 배치합니다. |
| 생태계 | [world.js](../src/ecology/world.js) | 한 단계마다 환경과 감각, 움직임, 접촉, 섭식을 순서대로 갱신합니다. |
| 행동 선택 | [controller.js](../src/behavior/controller.js), [routines.js](../src/behavior/routines.js) | 우선순위에 따라 이동 의도를 고르고, 접촉 뒤 최종 행동과 전환 시각을 기록합니다. |
| 섭식 | [profile.js](../src/feeding/profile.js), [timeline.js](../src/feeding/timeline.js) | 접근 방식과 포획 기관, 구강까지의 이송 경로, 삼키거나 자르는 과정을 연결합니다. |
| 충돌 | [collision.js](../src/ecology/collision.js), [camera-contact.js](../src/rendering/camera-contact.js) | 생물은 고정 시간 간격으로, 카메라는 화면에 표시되는 보간 자세를 기준으로 이동 경로를 검사합니다. |
| 보행과 유영 | [gait.js](../src/ecology/gait.js), [footing.js](../src/ecology/footing.js), [propulsion.js](../src/ecology/propulsion.js) | 충돌 보정 후의 위치에서 발별 지지점과 보폭, 물에 대한 추진력과 제동을 계산합니다. |
| 자세와 변형 | [visuals.js](../src/ecology/visuals.js), [swimming.js](../src/models/swimming.js), [shaders.js](../src/shaders.js) | 표시 시점의 자세를 보간하고 몸통, 발끝, 지느러미와 입을 움직입니다. |
| 그림 | [dive.js](../src/rendering/dive.js), [morsels.js](../src/rendering/morsels.js) | 해역의 3D 자원과 모델을 관리하고 먹이 입자를 그립니다. |
| 카메라 | [view.js](../src/rendering/view.js), [feeding-camera.js](../src/ecology/feeding-camera.js) | 일반 관찰과 섭식 확대에서 구도와 거리를 정합니다. |
| 기록과 재생 | [recording.js](../src/ecology/recording.js), [playback.js](../src/rendering/playback.js) | 시간별 자세를 저장하고 현재 재생 시점의 장면을 복원합니다. |
| 관찰 화면 | [observatory.js](../src/observation/observatory.js), [player.js](../src/observation/player.js) | 기록, 먹이망, 추천 장면과 재생 조작을 연결합니다. |
| 환경 조절 | [settings.js](../src/settings.js), [stocking.js](../src/ecology/stocking.js), [survey.js](../src/ecology/survey.js) | 개체 수, 자연 먹이, 해류, 지도 이동과 물결 자극을 다룹니다. |
| 탐사 일지 | [tracker.js](../src/journal/tracker.js), [storage.js](../src/journal/storage.js), [viewfinder.js](../src/journal/viewfinder.js) | 카메라에 보이는 개체의 발견·목격과 촬영을 판별하고 개인 기록과 사진을 브라우저에 저장합니다. |

### 관찰 환경과 재현 범위

- **현재 해역**은 `Ecosystem.live(zone, habitat, { population, offshore, seed })`로 만듭니다. 기본 개체 수 `population`의 범위는 12~96마리이고 초깃값은 56입니다. 외곽 상주 개체 수 `offshore`는 0, 16, 32, 48 가운데 하나이며 처음에는 0입니다. 배치를 바꾸면 해역의 다시 보기 기록을 새로 시작하고 개인 일지는 유지합니다.
- **추천 장면**은 [referenceRun](../src/ecology/highlights.js)이 별도 생태계에서 같은 접촉 판정과 섭식 동작을 이용해 조건에 맞는 사건을 찾습니다. 간결한 기준 배치에서는 생활 행동 예약, 다시 접근하기, 주변 개체에 가하는 힘 등 자유 탐사 전용 규칙을 생략합니다. 클릭한 사건을 재현하는 동안 현재 해역의 개체 수와 사냥 설정은 유지합니다.
- **껍데기 실험**은 [shellExperiment](../src/ecology/experiment.js)가 두 개체를 같은 위치에 놓습니다. 접촉할 때 놓치는 경우와 부수는 경우를 각각 계산합니다. 가상 먹잇감 지정은 이 실험에만 적용합니다.
- **격리 수조**는 [tank.js](../src/lab/tank.js)가 지정한 소수의 개체와 조건만으로 실행합니다. 사냥 성공 여부를 열어 둔 접근 실험과, 이미 접촉한 지점에서 동작을 확인하는 실험을 구분합니다. [사용 방법](expedition.md)과 `npm run lab`을 참고하세요.

### 자유 탐사의 해역과 회유

- [range.js](../src/ecology/range.js)에 중앙 구역의 반폭 16, 자유 탐사의 반폭 36, 해저 메시의 반폭 44를 둡니다. 각 먹이터에 바깥쪽 목적지가 하나씩 있습니다. 해구에서는 네 경로가 절벽 사이를 따라갑니다. 지도는 반경 4 안에 있는 생물을 집계합니다. 해구처럼 원이 겹치는 곳에서는 가까운 먹이터 한 곳에서만 셉니다. 격리 수조와 추천 장면에는 회유와 외곽 상주 개체를 적용하지 않습니다.
- [migration.js](../src/ecology/migration.js)는 탐사마다 별도의 경로 상태를 만듭니다. 먹이터별 무리는 시차를 두고 출발해 외곽에 머물다가 안쪽에서 다시 만납니다. 부착 생물과 바닥을 기는 개체는 남습니다. 개체 수가 적으면 중앙에 있던 유영 개체 일부가 먼저 모여 이동합니다.
- [population.js](../src/ecology/population.js)는 기본 개체를 배치한 뒤 각 해역에 서식하는 세 종으로 상주 무리를 구성합니다. 별도의 난수열로 위치를 정하고 몸통과 바위가 겹치는 자리는 다시 뽑습니다. `station`은 상주 먹이터이고 `route`는 회유 경로입니다. 상주 개체는 먹이를 쫓거나 위협을 피해 먹이터에서 벗어날 수 있습니다. 빈자리에는 같은 먹이터 가장자리에서 새 개체가 들어옵니다.
- [foraging.js](../src/ecology/foraging.js)는 기존 먹이 발생량을 이동 중인 먹이터에도 배분합니다. 상주 개체가 있으면 자연 먹이 발생량과 추가한 개체 수에 따라 바깥 먹이터 네 곳에도 순서대로 먹이가 생깁니다. 먹이 입자는 해역 전체에 최대 224개이며 빈자리가 40개 이하일 때는 외곽 공급을 미룹니다. [steering.js](../src/ecology/steering.js)는 무리 유영과 자유 유영 때 목표점을 반영합니다. 포식자는 같은 구역을 순찰하며, 먹잇감 발견과 접촉은 기존 감각과 충돌 판정에 따릅니다.
- [outer.js](../src/seafloor/outer.js)는 외곽의 바위, 자갈, 해역별 군락을 기존 해저 메시에 함께 넣습니다. 일반 해저에는 암릉 24곳에 바위 120개와 자갈 480개가 추가됩니다. 해구에는 절벽 양쪽을 따라 암릉 8곳을 두며, 중층에는 해저를 만들지 않습니다. 큰 바위는 충돌과 발 디딤에 반영합니다.
- [visibility.js](../src/seafloor/visibility.js)가 카메라에 보이는 구역을 추려 렌더링합니다. 같은 해역에서 개체 수를 바꾸면 지형과 충돌 높이, 원본 삼각형 인덱스를 재사용하고 생태계와 기록은 새로 만듭니다. [해류 표시](../src/ecology/currents.js)는 관찰 지점을 따라 기존 표본 830개의 위치를 옮깁니다.

### 개체 수가 늘어날 때의 계산과 렌더링

- [steering.js](../src/ecology/steering.js)의 `nearPairs`는 이동 직전 위치로 5×5 크기의 칸에 이웃 후보를 모읍니다. 가장 긴 개체와의 회피 거리와 무리 유영 반경을 모두 고려합니다. 칸에 들어 있는 앞선 개체만 확인한 뒤 현재 개체를 등록해 중복을 피하고 벡터 합산 순서를 유지합니다. 이동 뒤의 접촉 판정에는 별도의 충돌 검사를 사용합니다.
- 모든 생물의 행동과 충돌은 초당 30단계로 진행합니다. [engine.js](../src/engine.js)는 한 화면에 여러 단계가 들어가면 마지막 두 자세만 화면 보간에 쓰고 각 단계는 모두 기록기로 보냅니다.
- [camera.js](../src/ecology/camera.js)는 카메라와 생물 사이 거리에서 몸길이의 절반을 뺀 값이 26~34일 때 물안개 속 생물을 점차 흐리게 합니다. 34부터는 그리기를 생략합니다. 추적 대상과 상대는 계속 그립니다. [lighting.js](../src/ecology/lighting.js)는 기존 1024×1024 그림자 지도를 관찰 지점에 맞춰 한 텍셀 단위로 옮깁니다.

### 한 번의 섭식

1. `Ecosystem.tick()`은 1/30초씩 진행합니다. [food.js](../src/ecology/food.js)는 입자와 자원을, [odor.js](../src/ecology/odor.js)는 해류를 따라 퍼지는 냄새를 갱신합니다. 주변을 살피는 주기는 세 단계에 한 번입니다.
2. [foraging.js](../src/ecology/foraging.js)에서 먹이터 정보를 갱신하고 [steering.js](../src/ecology/steering.js)에서 이동합니다. [anatomy.js](../src/ecology/anatomy.js)는 관절과 입 위치를 계산합니다.
3. 움직이는 먹잇감은 [encounters.js](../src/ecology/encounters.js)에서 포획 여부를 판정합니다. [handling.js](../src/ecology/handling.js)에서 잡은 먹이를 다루는 자세와 절단 시점을 결정합니다. 입자 먹이는 [contacts.js](../src/ecology/contacts.js)에서 접촉 순서를 계산해 한 번만 섭취하게 합니다.
4. `world.emit()`으로 사건을 기록합니다. 사냥 번호는 추격과 포획, 잔해 섭취를 이어 주고 먹이 번호는 같은 조각을 두고 벌인 경쟁을 구분합니다.
5. `Recording.write()`는 충돌과 섭식 판정이 끝난 매 틱에 보행과 추진 상태를 갱신합니다. 90초 동안 초당 15개 기본 표본을 저장합니다. 보행은 두 표본 사이의 발 위치와 몸통 자세까지 보관합니다. 급후퇴, 포획, 동승 전환 등에는 해당 개체의 전체 중간 틱도 저장합니다. 재생할 때 개체 자리와 세대 번호를 함께 확인해 같은 자리에 새로 들어온 생물의 이동 경로가 이전 생물과 이어지지 않게 합니다.

### 포획과 이송을 바꾸는 위치

| 범위 | 파일과 기준 |
| --- | --- |
| 접근, 돌진, 빗나감 | [approach.js](../src/feeding/approach.js)는 목표의 속도와 입 방향으로 돌진 시점을 계산합니다. [pursuit.js](../src/feeding/pursuit.js)는 준비 자세와 제동, 추월, 선회, 매복, 포기를 다룹니다. 새 시도도 같은 추격 번호를 사용합니다. |
| 먹이와 접촉 | [capture.js](../src/feeding/capture.js)의 기관별 도달 거리와 개방 조건을 확인합니다. [contacts.js](../src/ecology/contacts.js)는 두 틱 사이 입과 먹잇감의 상대 이동을 검사합니다. 입은 방향이 있는 타원체로 근사합니다. 촉수와 집게, 여과 기관은 각각의 접점을 사용합니다. |
| 입에서 식도까지 | [transfer.js](../src/feeding/transfer.js)의 경로와 [processing.js](../src/feeding/processing.js)의 시간을 조합합니다. `mealPhase()`가 남은 삼킴 시간으로 진행률과 닫힘 횟수를 계산합니다. 턱과 먹이, 절단 효과는 이 값을 함께 읽습니다. |
| 반동과 주변 유체 | [load.js](../src/feeding/load.js)는 두 몸의 크기와 상대 속도로 반동과 먹잇감의 감쇠 운동을 계산합니다. [water.js](../src/feeding/water.js)는 사건 시각의 입 위치, 방향과 흐름을 저장합니다. 실제 입자와 주변 생물에 주는 힘은 다음 틱에 한 번 적용하고, 재생에서는 기록한 상태를 그립니다. |

### 두 생물이 함께 보이는 구도

- 실시간 추적과 다시 보기에서 [view.js](../src/rendering/view.js)가 두 생물의 크기와 거리를 이용해 구도를 잡습니다. 어린 왕게가 바다돼지에 매달릴 때는 관족 사이로 접점이 보이도록 바다돼지의 뒤를 따라갑니다. [동승 장면 검사](../tools/highlights.mjs)는 재생 막대를 옮길 때와 이어서 재생할 때 카메라의 방향과 해저 간격을 확인합니다.
- [labels.js](../src/observation/labels.js)는 두 이름표가 생물의 바깥쪽에 오도록 배치합니다. 화면에서 두 생물이 비슷한 높이일 때는 위아래 순서를 유지합니다. 제목과 재생 조작부의 크기가 바뀌면 이름표를 놓을 수 있는 범위를 다시 계산합니다.
- [격리 수조](../src/lab/framing.js)에서는 설정판과 재생 막대 사이에 구도를 고정합니다. 포획된 먹이는 이미 재등장 대기 상태여서 일반 추적에서 빠집니다. 수조는 입 위치부터 먹이 끝까지의 길이를 따로 반영합니다.

### 생활 행동과 기록의 경계

- [repertoire.js](../src/behavior/repertoire.js)가 종의 체형과 `life` 설정으로 가능한 행동을 구성합니다. 새 개체가 들어오면 세대별 난수 흐름으로 성향, 피로, 다음 행동 시각과 소화 상태를 초기화합니다. 식사와 직접 조종, 도피 등의 우선순위는 [controller.js](../src/behavior/controller.js)와 [routines.js](../src/behavior/routines.js)에서 확인합니다.
- [digestion.js](../src/behavior/digestion.js)는 영양을 얻은 식사를 소화 대기열에 모읍니다. 배설물에는 생산 개체와 세대를 남기며, 이를 먹어서 다시 배설물이 생기지 않습니다. [maintenance.js](../src/behavior/maintenance.js)는 낮과 밤, 피로와 주변 환경으로 휴식과 수면, 몸단장, 탈피를 선택합니다.
- [social.js](../src/behavior/social.js)는 두 개체의 세대와 역할을 하나의 구애 또는 영역 방어 행동으로 관리합니다. 개체마다 목표점과 속도를 주고 이동과 충돌 처리는 일반 유영과 같습니다. 위협이나 세대 교체, 시야 이탈이 발생하면 두 개체의 연결을 해제합니다.
- [events.js](../src/behavior/events.js)의 해역 사건에는 그 시점의 개체 번호와 위치, 시각이 남습니다. `onEvent`는 같은 종이 짧은 간격으로 반복한 사건을 묶어 생태 관찰 목록에 보냅니다. `onActivity`는 묶기 전에 일지로 전달합니다. 무리의 다른 개체가 먼저 먹이를 먹어도 화면에 보이는 개체의 기록을 남기기 위한 구분입니다.
- [export.js](../src/ecology/export.js)의 `ObservationHistory`는 묶기 전 사건에서 CSV에 필요한 값만 따로 보관합니다. 최근 90초 안에 같은 종이 여러 번 먹어도 각 먹이 번호와 섭취자가 남습니다. 해역을 바꾸거나 다시 시작하면 새 기록을 사용합니다.
- [sight.js](../src/journal/sight.js)가 카메라에 투영한 크기, 화면 경계, 지형과 앞쪽 생물, UI 가림을 검사합니다. [tracker.js](../src/journal/tracker.js)는 가시성 검사 사이에 발생한 짧은 사건을 다음 검사나 촬영 시점까지 보관합니다. 같은 세대의 개체가 계속 보일 때 기록하고, 구애는 두 상대가 모두 보여야 합니다. 저장할 때는 개체 객체를 제외하고 당시의 정보만 복사합니다.
- 목격 기록을 펼치면 [player.js](../src/journal/player.js)가 첫 목격 정보로 [3D 장면](../src/journal/scene.js)을 엽니다. [actions.js](../src/journal/actions.js)는 표본과 같은 모델에 재생 시각별 동작을 적용합니다. 현재 잠수와 분리된 화면을 하나만 유지하며 일지나 백업에 영상 파일을 추가하지 않습니다.
- [photograph.js](../src/journal/photograph.js)는 셔터 시점의 원본과 미리보기를 함께 만들고, [ledger.js](../src/journal/ledger.js)는 발견·목격·사진·표지 변경을 계산합니다. [storage.js](../src/journal/storage.js)는 사진과 대표 사진 번호를 한 트랜잭션에 씁니다. 먼저 사진 한 장을 쓰고 성공했을 때 나머지를 같은 트랜잭션에 추가합니다. 이 순서로 쓰면 WebKit 임시 프로필에서 이미지 저장이 거절돼도 중단 처리가 끝납니다.
- IndexedDB가 `Blob`을 거부하면 원본과 미리보기의 형식 및 바이트를 보존해 한 번 더 시도합니다. 기존 사진은 그대로 읽으며 백업 형식도 같습니다. 용량 초과 시에는 사용자가 내려받거나 재시도할 수 있도록 미리보기를 유지합니다. [backup.js](../src/journal/backup.js)는 버전이 있는 목록과 이미지 원본을 묶어 저장하며 복원 전에 참조와 형식을 검사합니다.

### 발끝과 지느러미가 움직이는 과정

- [기하 모델](../src/geometry.js)에서 한 발을 이루는 정점에 같은 발 번호와 뿌리에서 끝까지의 가중치를 붙입니다. `advanceGait()`는 발을 디딘 지점을 해역 좌표로 유지합니다. 처음 디딜 때 정한 지형 높이는 발을 옮길 때까지 유지합니다. 기록에는 몸 중심에서 그 지점까지의 차이를 몸길이로 나눠 저장합니다. 중간 틱에서는 발과 함께 위치, 회전, 붙드는 정도를 저장해 기울어지는 숙주에 매달린 왕게도 따라 움직입니다. `poseFeet()`가 표시 시각의 몸통 회전을 역으로 적용해야 회전 중 발이 함께 돌지 않습니다.
- [지형을 그릴 때](../src/terrain.js) 모래 높이와 단단한 물체의 삼각형 묶음을 남깁니다. [BedSurface](../src/seafloor/support.js)는 첫 조회 때 수평 위치별로 후보를 묶습니다. `Habitat.toeHeight()`는 모래와 그 위의 삼각형 높이를 구하고 가파른 단차에서는 충돌면으로 보정합니다. 발끝과 촉수, 먹이 조각에 이 값을 씁니다. 두 틱 사이에서 돌출부를 넘는 발만 `stepOver()`가 이동 곡선을 만들고, `followArc()`가 라이브와 재생에 같은 곡선을 적용합니다.
- [attention.js](../src/ecology/attention.js)는 눈이 향하는 방향과 앞·뒤 몸통 회전의 시차를 계산합니다. `Recording`은 모델에 필요한 시선과 섭식, 생활 동작 값만 16비트 정수로 보관합니다. [visuals.js](../src/ecology/visuals.js)가 두 자세 사이를 보간하고 셰이더에 전달합니다.
- 헤엄칠 때 `drive`는 속도에 따라 변합니다. `stroke`는 앞쪽 추진력, 뒤로 전달된 추진력, 제동, 종별 특수 동작을 각각 담습니다. 마지막 값은 급후퇴·분사나 덤보문어가 팔막을 내리는 정도입니다. 해류에 실려 이동하는 개체의 속도가 높아도 추진력은 낮을 수 있습니다.
- [표본 시연](../src/models/demonstration.js)은 같은 관절과 변형을 사용합니다. 동작 범위를 바꾸면 [구도 계산](../src/models/framing.js)과 `node tools/deformation.mjs`로 화면 경계와 지형 간격을 확인합니다. [동작별 비교 자료](motion-results.md)에 재생 장면과 측정 기준이 있습니다.

## 기능을 바꿀 때

- **식단 수정**은 [fauna](../src/fauna/)에서 해당 종의 `prey`와 `foods`를 확인합니다. 살아 있는 사냥감과 먹이 입자를 구분합니다. `npm run notes`로 [행동 목록](encounters.md)을 갱신합니다.
- **새로운 먹는 동작**은 해당 종의 `feeding`에서 `approach`, `capture`, `transfer`, `process`, `oral`과 `rig`를 선택합니다. `oral`은 모델 좌표계 안에서 몸길이로 나눈 입 안쪽 위치입니다. 기존 방식을 조합할 수 없을 때만 위 표의 함수를 추가합니다. [anatomy.js](../src/ecology/anatomy.js)의 접점과 함께 조정하세요. 화면의 관절 움직임을 바꾸면 [셰이더](../src/shaders.js)와 녹화 항목도 확인합니다. 재생 중에만 사라지는 동작은 `Recording`의 `channels`와 세대 교체 시 초기화부터 확인합니다.
- **생활 행동 추가**는 [activities.js](../src/behavior/activities.js)에 이름·분류·설명을 등록하고 `life` 조건과 중단 시점을 정합니다. 배설이나 탈피처럼 준비와 실행이 구분되면 실제 산출물이 나타날 때 사건을 발행합니다. [notes.js](../src/journal/notes.js)의 목격 가능 시점과 [수조 실험](../src/lab/tank.js)도 확인합니다.
- **일지 추천 변경**은 생물 정보의 `fieldEvent`에 대표 행동 이름을 넣습니다. [meal-events.js](../src/ecology/meal-events.js)의 섭식 분류와 생활 행동 조건으로 나머지 추천을 생성합니다. `npm run test:interactions`에서 수조와 대표 장면의 실제 사건을 검증하고, `npm run test:journal`에서 사용자 기록과 저장을 확인합니다.
- **추천 행동 추가**는 [highlights.js](../src/ecology/highlights.js)에 실제로 발생한 사건을 고르는 조건을 추가하고 [captions.js](../src/observation/captions.js)에 설명을 넣습니다. 최근 섭식에도 나타낼 사건이면 [meal-events.js](../src/ecology/meal-events.js)의 기준을 확인합니다.
- **카메라 수정**은 `node tools/meal-camera.mjs`로 접촉 전후의 화각과 지형 가림을 검사합니다. `npm run build` 후 `node tools/observing.mjs /tmp/pelagos-ui`로 휴대폰과 데스크톱의 실제 화면을 저장해 비교할 수 있습니다.

## 검사 순서

~~~sh
npm run test:simulation
npm run build
npm test
npm run test:pages
~~~

개체 배분과 상호작용의 장시간 변화를 확인하려면 `npm run test:continuity -- 600 96`을 실행합니다. 인수는 해역당 모의 초와 기본 개체 수입니다. `RESIDENTS=48 npm run test:continuity -- 600 96`으로 총 144마리 조건을 검사할 수 있습니다. 12, 56, 96마리를 각각 실행하면 세 조건의 먹이 경쟁, 포획과 유입, 기록 누락을 비교할 수 있습니다. 브라우저와 무관한 생태계 검사에서도 해저 지형에 따른 차폐가 적용되도록 지형을 먼저 생성합니다.
