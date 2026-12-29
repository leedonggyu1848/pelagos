"""Publish a fresh, unfilled QA workbook from the Korean checklist and live catalogue."""

import argparse
import io
import json
import re
import subprocess
import sys
import unicodedata
from collections import Counter
from datetime import datetime
from pathlib import Path
from zipfile import ZipFile

import xlsxwriter

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs" / "qa"
BOOK = DOCS / "Pelagos-QA.xlsx"
SITE = "https://leedonggyu1848.github.io/pelagos/"
REPO = "https://github.com/leedonggyu1848/pelagos"
RUN = REPO + "/actions/runs/52330347967"
BASE = "8a1600d1bba3ce1a1fc48b713055000a14c56d03"
STATUS = ["미실행", "통과", "실패", "차단", "해당 없음"]
SEVERITY = ["S1", "S2", "S3", "S4"]
STAGES = ["접수", "분석 중", "수정 중", "재검 대기", "재발", "종료", "보류"]
ISSUES = 100
DESCRIPTIONS = {
    "빠른 점검": "P0 · 배포 직후 필수 경로",
    "탐험과 조종": "해역 이동 · 시점 · 지도 · 조종",
    "도감과 표본": "검색 · 관계 · 표본실 조작",
    "환경과 생태": "시계 · 개체 수 · 먹이 · 물살",
    "섭식과 생활": "접촉 · 저항 · 수면 · 구애",
    "관찰과 재생": "CSV · 다시 보기 · 비교 실험",
    "촬영과 일지": "실시간 목격 · 초점 · 셔터",
    "개인 도감과 보관": "필터 · 대표 사진 · 백업 복원",
    "호환성과 안정성": "오프라인 · 모바일 · 장시간",
    "해역": "수심 · 수온 · 서식종과 지도",
    "표본": "종별 확대 부위 · 단면 7종",
    "먹이망": "해역별 종 조합 · 영양원",
    "대표 행동": "O에서 진입하는 행동 장면",
    "섭식 확대": "Z에서 진입하는 근접 장면",
    "추천 관찰": "실시간 해금 · 종별 자물쇠",
    "개발과 배포": "개발 수조 · 명령 · 배포 검사",
    "실험 수조": "조건을 지정한 고유 결과",
}
DEV = {"개발과 배포", "실험 수조"}

# This evidence is tied to the published build, independent of all manual verdicts.
JOBS = [
    (161847516261, "Build and package", "npm run build", "웹과 오프라인 ZIP 패키지 생성"),
    (161847516321, "Simulation / models", "npm run test:models", "표본·음영·충돌·관찰 노트 일치"),
    (161847515922, "Simulation / ecology", "npm run test:ecology", "해역별 생태 시뮬레이션"),
    (161847516357, "Simulation / interactions", "npm run test:interactions", "섭식·생활·일지·수조·추천 장면"),
    (161847516435, "Simulation / motion", "npm run test:motion", "걷기·지지점·자세와 직접 조종"),
    (
        161847516322,
        "Habitat continuity / 1",
        "node tools/continuity-shard.mjs 0 5",
        "캄브리아기 · 심해저 · 중층 하부",
    ),
    (
        161847516509,
        "Habitat continuity / 2",
        "node tools/continuity-shard.mjs 1 5",
        "오르도비스기 · 실루리아기 · 고래의 무덤",
    ),
    (
        161847516498,
        "Habitat continuity / 3",
        "node tools/continuity-shard.mjs 2 5",
        "데본기 · 석탄기 · 초심해 해구",
    ),
    (161847516512, "Habitat continuity / 4", "node tools/continuity-shard.mjs 3 5", "중층 수역 · 페름기"),
    (161847516380, "Habitat continuity / 5", "node tools/continuity-shard.mjs 4 5", "점심해층 · 빛의 경계"),
    (161847749110, "Chrome / guide", "PAGES_SUITE=guide npm run test:pages", "첫 화면·검색·일지 사진 저장"),
    (161847749076, "Chrome / replay", "PAGES_SUITE=replay npm run test:pages", "사냥 단계·도약·모바일 표본"),
    (161847749174, "Chrome / deep", "PAGES_SUITE=deep npm run test:pages", "심해 직접 진입과 모델 로딩"),
    (161847749077, "Chrome / retract", "PAGES_SUITE=retract npm run test:pages", "대왕관벌레 방어 수축 재생"),
    (
        161847749202,
        "Chrome / stimulus",
        "PAGES_SUITE=stimulus npm run test:pages",
        "플라티크리니테스 반응과 추적",
    ),
    (
        161847749228,
        "Chrome / offline",
        "PAGES_SUITE=offline npm run test:pages",
        "네트워크 없이 단일 파일과 단면 실행",
    ),
    (161847749145, "Chrome / journal", "npm run test:journal", "발견·촬영·두 탭·용량·모바일·백업"),
    (
        161848666654,
        "Deploy and verify GitHub Pages",
        "GitHub Actions · deploy",
        "공개 첫 페이지와 배포한 파일을 대조",
    ),
]


def cases():
    markdown = (DOCS / "checklist.md").read_text(encoding="utf-8")
    links = dict(re.findall(r"^\[([\w-]+)\]: (https://\S+)$", markdown, re.MULTILINE))
    groups = {}
    for line in markdown.splitlines():
        if line.startswith("## "):
            group = line[3:]
            if group in groups:
                raise ValueError(f"중복된 검사 시트 {group}")
            groups[group] = []
        elif line.startswith("| ["):
            first, *data = [cell.strip() for cell in line.strip("|").split("|")]
            key, ref = re.fullmatch(r"\[([A-Z]+-\d+)\]\[([\w-]+)\]", first).groups()
            groups[group].append([key, *data, links[ref]])
    matrix = subprocess.check_output(["node", "tools/qa/catalogue.mjs"], cwd=ROOT)
    catalogue = json.loads(matrix)
    if groups.keys() & catalogue.keys():
        raise ValueError("기능별 검사와 콘텐츠 시트 이름이 중복됩니다.")
    groups.update(catalogue)
    if groups.keys() != DESCRIPTIONS.keys() or not all(groups.values()):
        raise ValueError("시트 목록과 검사 항목이 다릅니다.")
    keys = set()
    for name, rows in groups.items():
        for row in rows:
            if len(row) != 8 or not all(row) or row[0] in keys or row[1] not in {"P0", "P1", "P2"}:
                raise ValueError(row)
            if (row[1] == "P0") != (name == "빠른 점검"):
                raise ValueError(row[0] + " P0 항목은 빠른 점검에서 관리하세요.")
            keys.add(row[0])
    counts = Counter(row[1] for rows in groups.values() for row in rows)
    if counts != {"P0": 16, "P1": 358, "P2": 726}:
        raise ValueError(f"우선순위별 검사 수가 바뀌었습니다. 사용 안내와 집계를 갱신하세요. {counts}")
    return {name: groups[name] for name in DESCRIPTIONS}


NAVY, BLUE, TEAL = "#08263D", "#164668", "#007866"
TEXT, GREY, EDGE = "#15324B", "#496278", "#D9E4ED"
SKY, SEA, SAND = "#E9F4FE", "#E0F6F0", "#FFF2CA"
PAPER, SNOW = "#FFFFFF", "#F3F7FA"
RED, AMBER, VIOLET = "#AB2B3B", "#995300", "#654995"
COLORS = {
    "통과": (SEA, "#006B56"),
    "실패": ("#FCE2E5", RED),
    "차단": (SAND, AMBER),
    "해당 없음": ("#EAEAF5", VIOLET),
    "미실행": ("#EDF2F6", GREY),
}


def text_height(fields, widths):
    # Account for wide Hangul, Latin word wrapping and explicit line breaks.
    def lines(value, width):
        capacity = max(4, width * 0.86 - 2)
        count = 0
        for part in value.split("\n"):
            count += 1
            used = 0
            for token in re.findall(r"\S+\s*", part):
                size = sum(2 if unicodedata.east_asian_width(c) in ("W", "F") else 1 for c in token)
                if used and used + size > capacity:
                    count += 1
                    used = 0
                while size > capacity:
                    count += 1
                    size -= capacity
                used += size
        return count

    return max(54, 13 + 16 * max(lines(v, w) for v, w in zip(fields, widths)))


def dropdown(sheet, cells, values, help_text):
    sheet.data_validation(
        cells,
        {
            "validate": "list",
            "source": values,
            "input_message": help_text,
            "error_title": "입력값 확인",
            "error_message": "목록에서 한 가지 값을 선택하세요.",
            "error_type": "stop",
        },
    )


def formula_if(cases):
    expr = '""'
    for cond, error in reversed(cases):
        expr = f'IF({cond},"{error}",{expr})'
    return "=" + expr


class QA:
    def __init__(self, data):
        self.data = data
        self.out = io.BytesIO()
        self.book = xlsxwriter.Workbook(self.out, {"strings_to_formulas": False, "strings_to_urls": False})
        self.book.set_properties(
            {
                "title": "PELAGOS | 전체 기능 QA",
                "subject": "브라우저 해양 생태계 기능 및 콘텐츠 검수",
                "author": "Pelagos",
                "created": datetime(2026, 12, 29),
            }
        )
        self.styles = {}
        self.home = self.book.add_worksheet("진행 현황")
        self.info = self.book.add_worksheet("실행 정보")
        self.sheets = {name: self.book.add_worksheet(name) for name in self.data}
        self.bugs = self.book.add_worksheet("결함 대장")
        self.history = self.book.add_worksheet("기준 검증")

    def fmt(self, bg=PAPER, ink=TEXT, size=10, bold=False, align="left", **extra):
        opt = dict(
            font_name="Malgun Gothic",
            font_size=size,
            font_color=ink,
            bg_color=bg,
            bold=bold,
            align=align,
            valign="vcenter",
            text_wrap=True,
            indent=int(align == "left"),
            **extra,
        )
        key = tuple(opt.items())
        if key not in self.styles:
            self.styles[key] = self.book.add_format(opt)
        return self.styles[key]

    def bar(self, bg=NAVY, ink=PAPER, size=10):
        return self.fmt(bg, ink, size, True, "center")

    def setup(self, ws, widths, tab, freeze=(3, 3), zoom=85):
        ws.set_zoom(zoom)
        ws.hide_gridlines(2)
        ws.set_tab_color(tab)
        ws.freeze_panes(*freeze)
        ws.set_paper(9)
        ws.set_landscape()
        ws.fit_to_pages(1, 0)
        ws.center_horizontally()
        ws.set_margins(0.3, 0.3, 0.4, 0.45)
        ws.set_footer("&LPELAGOS    /    &A&R&P   /   &N", {"margin": 0.18})
        for i, width in enumerate(widths):
            ws.set_column(i, i, width)

    def link(self, ws, address, target, text, style, tip=None):
        if ":" in address:
            ws.merge_range(address, "", style)
            address = address.split(":")[0]
        url = target if target.startswith("https://") else f"internal:'{target}'!A1"
        if ws.write_url(address, url, style, text, tip):
            raise ValueError((address, target))

    def header(self, ws, label, text):
        ws.set_row(0, 34)
        self.link(ws, "A1:C1", "진행 현황", "‹   PELAGOS     /     진행 현황", self.bar(SEA, TEAL))
        ws.merge_range("D1:H1", label, self.fmt(NAVY, PAPER, 14, True))
        self.link(ws, "I1", "실행 정보", "실행 정보", self.bar(SEA, TEAL))
        self.link(
            ws,
            "J1:M1",
            "결함 대장" if ws != self.bugs else "빠른 점검",
            "결함 대장   ›" if ws != self.bugs else "빠른 점검   ›",
            self.bar(SKY, BLUE),
        )
        ws.set_row(1, 38)
        ws.merge_range("A2:C2", "옅은 파랑   /   입력", self.bar(SKY, BLUE))
        ws.merge_range("D2:I2", text, self.fmt(SNOW, GREY, 10))
        message = (
            "심각도 기준은 실행 정보에 있습니다."
            if ws == self.bugs
            else "담당자와 확인일은 실행 정보의 기본값을 따릅니다."
        )
        ws.merge_range("J2:M2", message, self.fmt(SKY, BLUE, 9))

    def condition(self, ws, address, test, fill, text):
        style = self.book.add_format({"bg_color": fill, "font_color": text, "bold": True})
        ws.conditional_format(address, {"type": "formula", "criteria": test, "format": style})

    def cases(self, number, name, rows):
        ws = self.sheets[name]
        widths = [13, 9, 12, 14, 23, 26, 39, 44, 32, 14, 13, 15, 19]
        n = len(rows) + 3
        tab = VIOLET if name in DEV else (TEAL if number <= 9 else BLUE)
        self.setup(ws, widths, tab)
        guide = {
            "빠른 점검": "ID로 열거나 이전 검사 탭에서 계속하세요. SM-11~14는 같은 프로필에서 이어서 진행합니다.",
            "추천 관찰": "ID로 실시간 추적을 시작하세요. 목격 기회가 없으면 차단 사유와 관찰 시간을 적습니다. 대표 행동과 수조는 제외됩니다.",
            "실험 수조": "개발 전용  /  npm run lab  →  기본 배치와 생리값 사용  →  해역, 주체, 행동, 상대와 먹이를 행에 맞게 선택합니다.",
            "개발과 배포": "Node 22, Chrome과 전용 작업 사본을 사용하세요. 기존 CI 결과는 ‘기준 검증’에 별도로 있습니다.",
            "대표 행동": "ID로 직접 재생한 뒤 종료하고 O 목록에서도 같은 제목을 선택합니다. 일지의 목격 수에는 반영되지 않습니다.",
            "섭식 확대": "ID로 직접 재생한 뒤 종료하고 Z 추천 목록에서도 확인합니다. O와 같은 장면도 진입 경로별로 판정합니다.",
        }.get(
            name,
            "검사 ID는 시작 화면 또는 참고 문서입니다. C열에 판정을 선택하고 I~L열에 결과와 근거, 결함 ID, 담당자, 확인일을 남기세요.",
        )
        self.header(ws, f"{number:02}   /   {name}      ·      {len(rows)}개", guide)
        headers = [
            "검사 ID",
            "우선",
            "판정",
            "분류",
            "점검 항목",
            "시작 조건",
            "실행 순서",
            "통과 기준",
            "실제 결과 · 증거",
            "결함 ID",
            "담당자",
            "확인일",
            "입력 점검",
        ]
        ws.set_row(2, 28)
        for col, header in enumerate(headers):
            ws.write(2, col, header, self.bar(TEAL if col in (2, 8, 9, 10, 11) else BLUE))
        ws.autofilter(2, 0, n - 1, 12)
        ws.repeat_rows(0, 2)
        if name == "빠른 점검":
            ws.set_h_pagebreaks([11])
        ws.print_area(0, 0, n - 1, 8)
        dropdown(
            ws, f"C4:C{n}", STATUS, "실패 시 결함 대장에 등록하세요. 차단과 해당 없음에는 사유가 필요합니다."
        )
        ws.data_validation(
            f"L4:L{n}",
            {
                "validate": "date",
                "criteria": "between",
                "minimum": datetime(2000, 1, 1),
                "maximum": datetime(2199, 12, 31),
                "input_message": "YYYY-MM-DD",
            },
        )
        for status, color in COLORS.items():
            self.condition(ws, f"C4:C{n}", f'=$C4="{status}"', *color)
        self.condition(ws, f"M4:M{n}", '=$M4<>""', SAND, AMBER)
        for i, (key, priority, group, test, setup, steps, result, link) in enumerate(rows, 4):
            bg = SNOW if i % 2 else PAPER
            field = "#F0F7FF" if i % 2 else "#E7F2FD"
            record = [group, test, setup, steps, result]
            ws.set_row(i - 1, max(76 if name == "빠른 점검" else 0, text_height(record, widths[3:8])))
            self.link(
                ws,
                f"A{i}",
                link,
                key,
                self.fmt(bg, "#006194", 10, True, "center", underline=1),
                "시작 화면 또는 참고 자료 열기",
            )
            fill, ink = {"P0": ("#FFE6DA", "#9B3B10"), "P1": (SEA, TEAL), "P2": ("#F0EDF9", VIOLET)}[priority]
            ws.write(f"B{i}", priority, self.bar(fill, ink))
            ws.write(f"C{i}", "미실행", self.bar(field, GREY))
            for j, value in enumerate(record, 3):
                ws.write(i - 1, j, value, self.fmt(bg, BLUE if j == 3 else TEXT, 10, j == 4))
            for col in "IJKL":
                style = self.fmt(
                    field,
                    BLUE,
                    align="left" if col == "I" else "center",
                    num_format="yyyy-mm-dd" if col == "L" else "General",
                )
                if col in "KL":
                    default = "'실행 정보'!$C$6" if col == "K" else "'실행 정보'!$I$6"
                    ws.write_formula(
                        f"{col}{i}", f'=IF(OR(C{i}="미실행",{default}=""),"",{default})', style, ""
                    )
                else:
                    ws.write_blank(f"{col}{i}", None, style)
            issue_list = f"'결함 대장'!$A$4:$A${ISSUES + 3}"
            active = f"'결함 대장'!$B$4:$B${ISSUES + 3}"
            valid = ",".join(f'C{i}="{s}"' for s in STATUS)
            checks = [
                (f"NOT(OR({valid}))", "판정 확인"),
                (f'AND(OR(C{i}="실패",C{i}="차단",C{i}="해당 없음"),TRIM(I{i})="")', "결과·사유 필요"),
                (f'AND(C{i}="실패",J{i}="")', "결함 ID 필요"),
                (f'AND(J{i}<>"",COUNTIFS({issue_list},J{i},{active},"<>")<>1)', "결함 대장 확인"),
                (f'AND(C{i}<>"미실행",OR(K{i}="",NOT(ISNUMBER(L{i}))))', "담당·날짜 필요"),
            ]
            ws.write_formula(f"M{i}", formula_if(checks), self.bar(bg, AMBER, 9), "")

    def issues(self):
        ws = self.bugs
        last = ISSUES + 3
        self.setup(ws, [14, 14, 11, 14, 26, 32, 34, 28, 13, 15, 18, 29, 18], RED)
        self.header(
            ws,
            "결함 대장     /     재현과 재검증",
            "B열에 대표 검사 ID를 입력하고 해당 검사의 J열에 왼쪽 결함 ID를 적으세요. 종료 시 수정 버전과 재검증 근거를 남기세요.",
        )
        ws.set_row(2, 28)
        titles = [
            "결함 ID",
            "검사 ID",
            "심각도",
            "처리 상태",
            "증상 요약",
            "환경 · 재현 순서",
            "기대와 실제 차이",
            "증거 · 이슈 링크",
            "담당자",
            "발견일",
            "수정 버전",
            "재검증일 · 결과",
            "입력 점검",
        ]
        for j, title in enumerate(titles):
            ws.write(2, j, title, self.bar(TEAL if 1 <= j <= 11 else BLUE))
        ws.autofilter(2, 0, last - 1, 12)
        ws.repeat_rows(0, 2)
        ws.print_area(0, 0, last - 1, 12)
        dropdown(
            ws, f"C4:C{last}", SEVERITY, "S1 데이터 손실·실행 불가 / S2 핵심 기능 / S3 부분 오류 / S4 표시"
        )
        dropdown(ws, f"D4:D{last}", STAGES, "재검증 결과를 남긴 뒤 종료하세요.")
        for sev, status in zip(SEVERITY, ["실패", "차단", "해당 없음", "미실행"]):
            self.condition(ws, f"C4:C{last}", f'=$C4="{sev}"', *COLORS[status])
        self.condition(ws, f"D4:D{last}", '=$D4="종료"', *COLORS["통과"])
        self.condition(ws, f"M4:M{last}", '=$M4<>""', SAND, AMBER)
        for i in range(4, last + 1):
            ws.set_row(i - 1, 60)
            ws.write(f"A{i}", f"BUG-{i - 3:03d}", self.bar(SNOW, BLUE))
            for col in "BCDEFGHIJKL":
                style = self.fmt(
                    "#F1F7FC" if i % 2 else SKY,
                    align="left" if col in "EFGHL" else "center",
                    num_format="yyyy-mm-dd" if col == "J" else "General",
                )
                ws.write_blank(f"{col}{i}", None, style)
            ids = ",".join(
                f"COUNTIF('{name}'!$A$4:$A${len(rows) + 3},B{i})" for name, rows in self.data.items()
            )
            checks = [
                (f"COUNTA(B{i}:L{i})=0", ""),
                (f'OR(B{i}="",SUM({ids})<>1)', "검사 ID 확인"),
                (f'OR(C{i}="",D{i}="",E{i}="")', "분류·요약 필요"),
                (f'OR(F{i}="",G{i}="")', "재현 정보 필요"),
                (f'AND(D{i}="종료",OR(K{i}="",L{i}=""))', "재검증 필요"),
            ]
            ws.write_formula(f"M{i}", formula_if(checks), self.bar(SNOW, AMBER, 9), "")

    def environment(self):
        ws = self.info
        self.setup(ws, [12] * 12, TEAL, (2, 0), 90)
        ws.fit_to_pages(1, 1)
        ws.set_row(0, 36)
        self.link(ws, "A1:B1", "진행 현황", "‹   진행 현황", self.bar(SEA, TEAL))
        ws.merge_range("C1:J1", "01     실행 정보와 판정 기준", self.fmt(NAVY, PAPER, 15, True))
        self.link(ws, "K1:L1", "빠른 점검", "빠른 점검   ›", self.bar(SKY, BLUE))
        ws.set_row(1, 30)
        ws.merge_range(
            "A2:L2",
            "원본은 비워 두세요. 빌드와 환경별로 사본을 만들고 파란 칸을 채운 뒤 빠른 점검부터 시작합니다.",
            self.fmt(SEA, TEAL, 11, True),
        )
        fields = [
            ("검수 이름", "빌드 · 커밋"),
            ("실행 방식", "주소 · 파일명"),
            ("장치 · 운영체제", "브라우저 · 버전"),
            ("기본 담당자", "기본 확인일"),
            ("화면 크기 · 배율", "GPU · 가속 여부"),
            ("저장소 · 프로필", "네트워크 · 입력"),
        ]
        for i, (first, second) in enumerate(fields, 3):
            ws.set_row(i - 1, 27)
            for left, right, label in [("A", "B", first), ("G", "H", second)]:
                ws.merge_range(f"{left}{i}:{right}{i}", label, self.bar(SNOW, BLUE))
            for left, right in [("C", "F"), ("I", "L")]:
                date = i == 6 and left == "I"
                ws.merge_range(
                    f"{left}{i}:{right}{i}",
                    "",
                    self.fmt(
                        SKY,
                        BLUE,
                        11,
                        True,
                        bottom=1,
                        bottom_color=EDGE,
                        num_format="yyyy-mm-dd" if date else "General",
                    ),
                )
        dropdown(ws, "C4", ["공개 웹", "오프라인 파일", "로컬 빌드", "개발 서버"], "실행 대상 선택")
        ws.data_validation(
            "I6",
            {
                "validate": "date",
                "criteria": "between",
                "minimum": datetime(2000, 1, 1),
                "maximum": datetime(2199, 12, 31),
                "input_message": "YYYY-MM-DD",
            },
        )

        def note(row, title, message, height=28):
            ws.set_row(row - 1, height)
            ws.merge_range(f"A{row}:B{row}", title, self.bar(BLUE))
            ws.merge_range(f"C{row}:L{row}", message, self.fmt(SNOW if row % 2 else PAPER))

        note(
            9,
            "기본값",
            "판정한 행의 K·L열은 위 기본값을 따릅니다. 다른 담당자나 날짜는 개별 행에 입력합니다. 기본값을 바꾸면 수식이 있는 모든 행이 갱신됩니다.",
            36,
        )
        note(
            10,
            "검사 순서",
            "P0는 처음부터 저장·복원까지의 필수 경로, P1은 주요 기능과 콘텐츠, P2는 예외·반복·세부 조합입니다. 전체 검수에는 세 단계가 모두 포함됩니다.",
            35,
        )
        note(
            11,
            "시작 환경",
            "기본은 56마리, 1배속, 포식 켬입니다. WebGL 2와 가속을 확인하세요. 삭제와 복원은 백업한 테스트 프로필에서만 진행합니다.",
            32,
        )
        note(
            12,
            "기기 범위",
            "데스크톱 키보드·마우스, 휴대폰 터치·가로세로 전환, 오프라인 파일을 구분하세요. 에뮬레이션과 실기기 여부도 기록합니다.",
            32,
        )
        for i, (status, tip) in enumerate(
            [
                ("미실행", "아직 시작하지 않은 항목입니다. 자동 검사 결과는 ‘기준 검증’에 따로 있습니다."),
                (
                    "통과",
                    "해당 버전과 기기에서 모든 통과 기준을 확인했습니다. 필요한 수치와 증거를 I열에 적습니다.",
                ),
                (
                    "실패",
                    "기대와 다른 결과가 재현됐습니다. I열에 차이를 적고 결함 대장에 등록한 ID를 J열에 연결합니다.",
                ),
                (
                    "차단",
                    "장치나 발생 조건 때문에 판정할 수 없습니다. 발생하지 않은 희귀 행동은 관찰 시간과 조건을 적고 재시도합니다.",
                ),
                (
                    "해당 없음",
                    "이번 환경이나 검수 범위에 적용되지 않습니다. 사유를 명시하면 완료율의 분모에서 제외합니다.",
                ),
            ],
            13,
        ):
            note(i, status, tip)
            ws.write(f"A{i}", status, self.bar(*COLORS[status]))
        note(
            18,
            "계산 기준",
            "완료율은 (통과+실패) ÷ (전체−해당 없음), 통과율은 통과 ÷ (통과+실패)입니다. 분모가 0이면 대시로 표시합니다. 차단은 미완료입니다.",
            34,
        )
        note(
            19,
            "결함 심각도",
            "S1 실행 불가·기록 손실   /   S2 핵심 기능 불가   /   S3 우회 가능한 오류   /   S4 경미한 문구·표시 문제",
        )
        note(
            20,
            "재검증",
            "수정 버전과 재검증 날짜·근거를 대장에 남긴 뒤 판정을 갱신합니다. 이전 실패 근거는 보존하고 재발하면 대장을 다시 엽니다.",
            31,
        )
        note(
            21,
            "마감 확인",
            "적용 대상의 미실행·차단, 입력 점검, P0 미통과, 미해결 결함을 검토하세요. 통과율만으로 출시를 판단하지 않습니다.",
            31,
        )
        ws.print_area("A1:L21")

    def dashboard(self):
        ws = self.home
        self.setup(ws, [7, 22, 9, 9, 9, 9, 10, 11, 11, 11, 11, 32], NAVY, (7, 0), 90)
        ws.fit_to_pages(1, 1)
        ws.set_row(0, 38)
        ws.merge_range("A1:B1", "P E L A G O S", self.bar(TEAL, PAPER, 14))
        ws.merge_range("C1:J1", "전체 기능 QA     /     진행 현황", self.fmt(NAVY, PAPER, 16, True))
        self.link(ws, "K1:L1", SITE, "브라우저에서 탐험 시작   ↗", self.bar(SEA, TEAL, 11))
        ws.set_row(1, 30)
        for cells, page, text, fill in [
            ("A2:B2", "실행 정보", "01   실행 정보 입력", BLUE),
            ("C2:E2", "빠른 점검", "02   빠른 점검", TEAL),
            ("F2:H2", "결함 대장", "03   결함 대장", BLUE),
            ("I2:K2", "기준 검증", "자동 검사 근거", TEAL),
            ("L2", REPO + "/tree/main/docs/qa", "검수 안내서   ↗", BLUE),
        ]:
            self.link(ws, cells, page, text, self.bar(SEA if fill == TEAL else SKY, fill))
        ws.set_row(2, 30)
        ws.merge_range(
            "A3:L3",
            "환경별 사본에서 시작합니다. 아래 시트명을 누른 뒤 C열에 판정을 선택하세요. I~L열은 결과·결함 ID·담당자·확인일입니다.",
            self.fmt(SKY, BLUE, 11),
        )

        player = sum(len(v) for name, v in self.data.items() if name not in DEV)
        total = sum(map(len, self.data.values()))
        start = 8
        end = start + len(self.data) - 1
        summary = end + 3
        ws.set_row(3, 21)
        ws.set_row(4, 34)
        indicators = [
            ("A", "B", "P0 통과", '=D8&" / "&C8', "0 / " + str(len(self.data["빠른 점검"])), SEA, TEAL),
            ("C", "E", "전체 완료율", f"=I{summary}", 0, SKY, BLUE),
            ("F", "H", "실패 + 차단", f"=E{summary}+F{summary}", 0, "#FDE9E7", RED),
            (
                "I",
                "K",
                "미해결 결함",
                f"=COUNTIF('결함 대장'!B4:B{ISSUES + 3},\"<>\")-COUNTIFS('결함 대장'!B4:B{ISSUES + 3},\"<>\",'결함 대장'!D4:D{ISSUES + 3},\"종료\")",
                0,
                SAND,
                AMBER,
            ),
            (
                "L",
                "L",
                "입력 점검  /  검사 + 결함",
                f"=K{summary}+COUNTIF('결함 대장'!M4:M{ISSUES + 3},\"?*\")",
                0,
                "#ECE9F7",
                VIOLET,
            ),
        ]
        for a, b, label, expression, value, fill, ink in indicators:
            style = self.fmt(fill, ink, 18, True, "center", num_format="0.0%" if a == "C" else "General")
            if a == b:
                ws.write(a + "4", label, self.bar(fill, ink))
            else:
                ws.merge_range(f"{a}4:{b}4", label, self.bar(fill, ink))
                ws.merge_range(f"{a}5:{b}5", "", style)
            ws.write_formula(a + "5", expression, style, value)
        ws.set_row(5, 7)
        ws.set_row(6, 25)
        for j, title in enumerate(
            [
                "순서",
                "시트 열기",
                "전체",
                "통과",
                "실패",
                "차단",
                "미실행",
                "해당 없음",
                "완료율",
                "통과율",
                "입력 점검",
                "검사 범위",
            ]
        ):
            ws.write(6, j, title, self.bar(NAVY))

        def percentages(row, bg, ink):
            style = self.fmt(bg, ink, 10, True, "center", num_format="0.0%")
            ws.write_formula(f"I{row}", f'=IF(C{row}=H{row},"–",(D{row}+E{row})/(C{row}-H{row}))', style, 0)
            ws.write_formula(f"J{row}", f'=IF(D{row}+E{row}=0,"–",D{row}/(D{row}+E{row}))', style, "–")

        for row, (name, items) in enumerate(self.data.items(), start):
            count = len(items)
            ws.set_row(row - 1, 23)
            color = VIOLET if name in DEV else TEAL if row < start + 9 else BLUE
            bg = SNOW if row % 2 else PAPER
            ws.write(f"A{row}", f"{row - start + 1:02d}", self.bar(bg, color, 9))
            self.link(ws, f"B{row}", name, name, self.fmt(bg, color, 10, True, underline=1))
            ws.write(f"C{row}", count, self.bar(bg, TEXT))
            for letter, status in zip("DEFGHK", ["통과", "실패", "차단", "미실행", "해당 없음", "?*"]):
                ref = "M" if letter == "K" else "C"
                formula = f"""=COUNTIF('{name}'!{ref}4:{ref}{count + 3},"{status}")"""
                if letter == "G":
                    # A cleared or pasted invalid status remains unfinished and is also flagged in M.
                    formula = f"=C{row}-D{row}-E{row}-F{row}-H{row}"
                ws.write_formula(
                    f"{letter}{row}",
                    formula,
                    self.fmt(bg, GREY, align="center"),
                    count if letter == "G" else 0,
                )
            percentages(row, bg, BLUE)
            ws.write(f"L{row}", DESCRIPTIONS[name], self.fmt(bg, GREY))
        split = end - len(DEV)
        for row, (name, first, last, count, fill, ink) in enumerate(
            [
                ("플레이어", start, split, player, SEA, TEAL),
                ("개발·배포", split + 1, end, total - player, "#F1EEF8", VIOLET),
                ("전체", start, end, total, NAVY, PAPER),
            ],
            end + 1,
        ):
            ws.set_row(row - 1, 25)
            ws.merge_range(f"A{row}:B{row}", name, self.bar(fill, ink, 11))
            for letter in "CDEFGHK":
                ws.write_formula(
                    f"{letter}{row}",
                    f"=SUM({letter}{first}:{letter}{last})",
                    self.bar(fill, ink),
                    count if letter in "CG" else 0,
                )
            percentages(row, fill, ink)
            ws.write_formula(
                f"L{row}",
                f'=(D{row}+E{row})&" / "&(C{row}-H{row})&"건 판정"',
                self.bar(fill, ink),
                f"0 / {count}건 판정",
            )
        for letter, status in [("E", "실패"), ("F", "차단"), ("K", "차단")]:
            self.condition(ws, f"{letter}{start}:{letter}{end}", f"=${letter}{start}>0", *COLORS[status])
        for i, text in enumerate(
            [
                "완료율은 해당 없음을 제외하고 통과·실패를 집계합니다. 차단은 미완료이며, 통과율은 판정한 항목만 비교합니다.",
                "목격 기회를 얻지 못한 경우 차단과 사유를 남기세요. 실시간에서 직접 본 행동만 일지에 남습니다. 수조와 다시 보기는 제외됩니다.",
                f"기준 빌드  {BASE[:7]}    ·    자동 검사 {len(JOBS)}건은 이 표에 합산하지 않습니다. 색상과 관계없이 판정 텍스트와 입력 점검을 확인하세요.",
            ],
            summary + 1,
        ):
            ws.set_row(i - 1, 23)
            ws.merge_range(f"A{i}:L{i}", text, self.fmt(SNOW if i % 2 else PAPER, GREY, 10))
        ws.print_area(f"A1:L{summary + 3}")

    def evidence(self):
        ws = self.history
        self.setup(ws, [6, 37, 12, 47, 48], BLUE, (4, 0), 90)
        ws.fit_to_pages(1, 1)
        ws.set_row(0, 35)
        self.link(ws, "A1:B1", "진행 현황", "‹   PELAGOS    /    진행 현황", self.bar(SEA, TEAL))
        ws.merge_range(
            "C1:E1",
            f"기준 검증     /     GitHub Actions     ·     {len(JOBS)} / {len(JOBS)} 성공",
            self.fmt(NAVY, PAPER, 14, True),
        )
        ws.set_row(1, 27)
        self.link(ws, "A2:B2", REPO + "/commit/" + BASE, f"기준 커밋   {BASE[:7]}   ↗", self.bar(SEA, TEAL))
        self.link(ws, "C2:D2", RUN, f"2026-12-29 KST    /    실행 기록 #{RUN.rsplit('/', 1)[-1]}   ↗", self.bar(SKY, BLUE))
        self.link(
            ws,
            "E2",
            REPO + "/blob/" + BASE + "/.github/workflows/pages.yml",
            "검사에 사용된 워크플로   ↗",
            self.bar(SEA, TEAL),
        )
        ws.set_row(2, 31)
        ws.merge_range(
            "A3:E3",
            "해당 버전의 자동 검증 이력입니다. 작업명을 누르면 근거가 열립니다. 새 검수의 판정과 기기별 육안 검사는 별도로 기록하세요.",
            self.fmt(SNOW, GREY, 11),
        )
        ws.set_row(3, 24)
        ws.write_row(
            "A4", ["번호", "검사 작업  ↗", "결과", "재현 명령 또는 단계", "검사 범위"], self.bar(BLUE)
        )
        for i, (job, title, command, scope) in enumerate(JOBS, 5):
            bg = PAPER if i % 2 else SNOW
            ws.set_row(i - 1, 30)
            ws.write(f"A{i}", i - 4, self.bar(bg, GREY))
            self.link(ws, f"B{i}", f"{RUN}/job/{job}", title, self.fmt(bg, BLUE, 10, True, underline=1))
            ws.write(f"C{i}", "성공", self.bar(SEA, TEAL))
            ws.write(f"D{i}", command, self.fmt(bg, BLUE, 10))
            ws.write(f"E{i}", scope, self.fmt(bg))
        ws.merge_range(
            "A23:E23",
            "Ubuntu 24.04 · Node 22 · Chrome   /   연속 실행은 각 해역에서 모의 시간 10분입니다. 브라우저 검사는 먼저 같은 커밋을 빌드하세요.",
            self.fmt(SEA, TEAL),
        )
        ws.set_row(22, 26)
        ws.print_area("A1:E23")

    def render(self):
        self.dashboard()
        self.environment()
        for idx, (name, rows) in enumerate(self.data.items(), 1):
            self.cases(idx, name, rows)
        self.issues()
        self.evidence()
        self.book.close()
        return self.out.getvalue()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true", help="Check the committed template without writing it.")
    cli.add_argument("--output", type=Path, default=BOOK)
    args = cli.parse_args()
    data = cases()
    blob = QA(data).render()
    if args.check:
        # Compare decompressed OOXML, ignoring ZIP timestamps and compression.
        with ZipFile(args.output) as old, ZipFile(io.BytesIO(blob)) as new:
            if old.namelist() != new.namelist() or any(old.read(p) != new.read(p) for p in new.namelist()):
                sys.exit("QA 문서가 현재 검사 목록과 다릅니다. 원본 양식을 다시 생성하세요.")
    else:
        args.output.write_bytes(blob)
    print(f"{args.output.name}   {len(data)}개 검사 시트   {sum(map(len, data.values())):,}개 항목")


if __name__ == "__main__":
    main()
