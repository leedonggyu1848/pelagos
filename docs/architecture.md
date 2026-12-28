# Pelagos 구조와 기능 확장 방법

생물이 먹이를 잡을 때 무슨 일이 일어나는지는 생태계에서 결정합니다. 화면은 생태계의 현재 상태나 녹화한 상태를 읽습니다. 같은 사냥을 다른 각도로 다시 봐도 포획 결과와 다음 바다의 난수 순서는 유지됩니다.

## 실행 흐름

| 영역 | 진입점 | 맡은 일 |
| --- | --- | --- |
| 앱 | [main.js](../src/main.js), [engine.js](../src/engine.js) | 입력과 주소를 읽고 Ocean에서 시간, 해역, 시점과 재생 상태를 조정합니다. |
| 종과 해역 | [data.js](../src/data.js), [fauna](../src/fauna/) | 종별 먹이, 속도, 형태, 해역 목록과 기준 배치를 연결합니다. |
| 개체군 | [range.js](../src/ecology/range.js), [population.js](../src/ecology/population.js) | 관찰 범위, 해역별 먹이터와 목표 개체 수에 맞춰 생물을 배치합니다. |
| 생태계 | [world.js](../src/ecology/world.js) | 한 단계마다 환경과 감각, 움직임, 접촉, 섭식을 순서대로 갱신합니다. |
| 충돌 | [collision.js](../src/ecology/collision.js), [camera-contact.js](../src/rendering/camera-contact.js) | 생물은 고정 시간 간격으로, 카메라는 화면에 표시되는 보간 자세를 기준으로 이동 경로를 검사합니다. |
| 보행과 유영 | [gait.js](../src/ecology/gait.js), [footing.js](../src/ecology/footing.js), [propulsion.js](../src/ecology/propulsion.js) | 충돌 보정 후의 위치에서 발별 지지점과 보폭, 물에 대한 추진력과 제동을 계산합니다. |
| 자세와 변형 | [visuals.js](../src/ecology/visuals.js), [swimming.js](../src/models/swimming.js), [shaders.js](../src/shaders.js) | 표시 시점의 자세를 보간하고 몸통, 발끝, 지느러미와 입을 움직입니다. |
| 그림 | [dive.js](../src/rendering/dive.js), [morsels.js](../src/rendering/morsels.js) | 해역의 3D 자원과 모델을 관리하고 먹이 입자를 그립니다. |
| 카메라 | [view.js](../src/rendering/view.js), [feeding-camera.js](../src/ecology/feeding-camera.js) | 일반 관찰과 섭식 확대에서 구도와 거리를 정합니다. |
| 기록과 재생 | [recording.js](../src/ecology/recording.js), [playback.js](../src/rendering/playback.js) | 시간별 자세를 저장하고 현재 재생 시점의 장면을 복원합니다. |
| 관찰 화면 | [observatory.js](../src/observation/observatory.js), [player.js](../src/observation/player.js) | 기록, 먹이망, 추천 장면과 재생 조작을 연결합니다. |
| 환경 조절 | [settings.js](../src/settings.js), [stocking.js](../src/ecology/stocking.js), [survey.js](../src/ecology/survey.js) | 개체 수, 자연 먹이, 해류, 지도 이동과 물결 자극을 다룹니다. |

### 세 가지 관찰 환경

- **현재 해역**은 `Ecosystem.live(zone, habitat, { population, seed })`로 만듭니다. 처음에는 56마리이고 12~96마리를 지정할 수 있습니다. 배치를 바꾸면 기록도 새로 시작합니다.
- **추천 장면**은 [referenceRun](../src/ecology/highlights.js)이 별도 생태계에서 같은 규칙을 실행하고 조건에 맞는 사건을 찾습니다. 클릭한 사건을 재현하는 동안 현재 해역의 개체 수와 사냥 설정은 유지합니다.
- **껍데기 실험**은 [shellExperiment](../src/ecology/experiment.js)가 두 개체를 같은 위치에 놓습니다. 접촉할 때 놓치는 경우와 부수는 경우를 각각 계산합니다. 가상 먹잇감 지정은 이 실험에만 적용합니다.

### 한 번의 섭식

1. `Ecosystem.tick()`은 1/30초씩 진행합니다. [food.js](../src/ecology/food.js)는 입자와 자원을, [odor.js](../src/ecology/odor.js)는 해류를 따라 퍼지는 냄새를 갱신합니다. 주변을 살피는 주기는 세 단계에 한 번입니다.
2. [foraging.js](../src/ecology/foraging.js)에서 먹이터 정보를 갱신하고 [steering.js](../src/ecology/steering.js)에서 이동합니다. [anatomy.js](../src/ecology/anatomy.js)는 관절과 입 위치를 계산합니다.
3. 움직이는 먹잇감은 [encounters.js](../src/ecology/encounters.js)에서 포획 여부를 판정합니다. [handling.js](../src/ecology/handling.js)에서 잡은 먹이를 다루는 자세와 절단 시점을 결정합니다. 입자 먹이는 [contacts.js](../src/ecology/contacts.js)에서 접촉 순서를 계산해 한 번만 섭취하게 합니다.
4. `world.emit()`으로 사건을 기록합니다. 사냥 번호는 추격과 포획, 잔해 섭취를 이어 주고 먹이 번호는 같은 조각을 두고 벌인 경쟁을 구분합니다.
5. `Recording.write()`는 충돌과 섭식 판정이 끝난 매 틱에 보행과 추진 상태를 갱신합니다. 90초 동안 초당 15개 기본 표본을 저장합니다. 보행은 두 표본 사이의 발 위치와 몸통 자세까지 보관합니다. 급후퇴, 포획, 동승 전환 등에는 해당 개체의 전체 중간 틱도 저장합니다. 재생할 때 개체 자리와 세대 번호를 함께 확인해 같은 자리에 새로 들어온 생물의 이동 경로가 이전 생물과 이어지지 않게 합니다.

### 발끝과 지느러미가 움직이는 과정

- [기하 모델](../src/geometry.js)에서 한 발을 이루는 정점에 같은 발 번호와 뿌리에서 끝까지의 가중치를 붙입니다. `advanceGait()`는 발을 디딘 지점을 해역 좌표로 유지합니다. 처음 디딜 때 정한 지형 높이는 발을 옮길 때까지 유지합니다. 기록에는 몸 중심에서 그 지점까지의 차이를 몸길이로 나눠 저장합니다. 중간 틱에서는 발과 함께 위치, 회전, 붙드는 정도를 저장해 기울어지는 숙주에 매달린 왕게도 따라 움직입니다. `poseFeet()`가 표시 시각의 몸통 회전을 역으로 적용해야 회전 중 발이 함께 돌지 않습니다.
- [지형을 그릴 때](../src/terrain.js) 모래 높이와 단단한 물체의 삼각형 묶음을 남깁니다. [BedSurface](../src/seafloor/support.js)는 첫 조회 때 수평 위치별로 후보를 묶습니다. `Habitat.toeHeight()`는 모래와 그 위의 삼각형 높이를 구하고 가파른 단차에서는 충돌면으로 보정합니다. 발끝과 촉수, 먹이 조각에 이 값을 씁니다. 두 틱 사이에서 돌출부를 넘는 발만 `stepOver()`가 이동 곡선을 만들고, `followArc()`가 라이브와 재생에 같은 곡선을 적용합니다.
- 헤엄칠 때 `drive`는 속도에 따라 변합니다. `stroke`는 앞쪽 추진력, 뒤로 전달된 추진력, 제동, 종별 특수 동작을 각각 담습니다. 마지막 값은 급후퇴·분사나 덤보문어가 팔막을 내리는 정도입니다. 해류에 실려 이동하는 개체의 속도가 높아도 추진력은 낮을 수 있습니다.
- [표본 시연](../src/models/demonstration.js)은 같은 관절과 변형을 사용합니다. 동작 범위를 바꾸면 [구도 계산](../src/models/framing.js)과 `node tools/deformation.mjs`로 화면 경계와 지형 간격을 확인합니다. [동작별 비교 자료](motion-results.md)에 재생 장면과 측정 기준이 있습니다.

## 기능을 바꿀 때

- **식단 수정**은 [fauna](../src/fauna/)에서 해당 종의 `prey`와 `foods`를 확인합니다. 살아 있는 사냥감과 먹이 입자를 구분합니다. `npm run notes`로 [행동 목록](encounters.md)을 갱신합니다.
- **새로운 먹는 동작**은 [handling.js](../src/ecology/handling.js)의 처리 방식과 [anatomy.js](../src/ecology/anatomy.js)의 접점을 함께 조정합니다. 화면의 관절 움직임을 바꾸면 [셰이더](../src/shaders.js)와 녹화 항목도 확인합니다. 재생 중에만 사라지는 동작은 `Recording`의 `channels`와 세대 교체 시 초기화부터 확인합니다.
- **추천 행동 추가**는 [highlights.js](../src/ecology/highlights.js)에 실제로 발생한 사건을 고르는 조건을 추가하고 [captions.js](../src/observation/captions.js)에 설명을 넣습니다. 최근 섭식에도 나타낼 사건이면 [meal-events.js](../src/ecology/meal-events.js)의 기준을 확인합니다.
- **카메라 수정**은 `node tools/meal-camera.mjs`로 접촉 전후의 화각과 지형 가림을 검사합니다. `npm run build` 후 `node tools/observing.mjs /tmp/pelagos-ui`로 휴대폰과 데스크톱의 실제 화면을 저장해 비교할 수 있습니다.

## 검사 순서

~~~sh
npm run test:simulation
npm run build
npm test
npm run test:pages
~~~

개체 배분과 상호작용의 장시간 변화를 확인하려면 `npm run test:continuity -- 600 96`을 실행합니다. 인수는 해역당 모의 초와 목표 개체 수입니다. 12, 56, 96마리를 각각 실행하면 세 조건의 먹이 경쟁, 포획과 유입, 기록 누락을 비교할 수 있습니다. 브라우저와 무관한 생태계 검사에서도 해저 지형에 따른 차폐가 적용되도록 지형을 먼저 생성합니다.
