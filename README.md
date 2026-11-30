# Booklens · 영어 원서 읽기

텍스트가 들어 있는 영어 PDF를 열고 문장을 누르면 한국어로 문장 구조를 짚어 줍니다. 주요 단어와 표현의 사전 뜻을 살펴보고, 문장 속 다른 단어를 골라 보거나 단어장에 저장할 수 있습니다. 작은 화면에서는 본문을 유지한 채 화면 아래에서 해설을 엽니다.

## Windows에서 열기

이 폴더에서 PowerShell을 열고 다음 명령을 실행하세요.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\preview.ps1
```

브라우저에서 [http://127.0.0.1:4173/](http://127.0.0.1:4173/)을 엽니다. 샘플을 바로 읽거나 **PDF 열기**에서 원서를 선택하세요. 다른 포트가 필요하면 명령 뒤에 `-Port 4180`처럼 붙이면 됩니다. Python이 설치된 환경에서는 `python -m http.server 4173 --bind 127.0.0.1 --directory docs`로도 실행할 수 있습니다.

## GitHub Pages 배포

1. 이 프로젝트의 파일을 원하는 GitHub 저장소에 올립니다. 빈 파일인 `docs/.nojekyll`도 포함합니다.
2. 저장소에서 **Settings → Pages**를 열고 **Deploy from a branch**를 선택합니다.
3. 올린 브랜치와 `/docs` 폴더를 선택하고 **Save**를 누릅니다. 배포가 완료되면 Pages에 표시되는 주소를 휴대폰이나 태블릿에서 열 수 있습니다.

웹사이트 파일은 `docs/` 안에 들어 있습니다. 별도 빌드나 API 키 없이 정적 호스팅에 올릴 수 있습니다. [GitHub Pages 배포 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 읽기와 분석 범위

- **읽기 모드**에서는 본문이 화면 너비에 맞춰 줄바꿈됩니다. 문장을 누르면 해설이 열립니다. **PDF 원본**에서는 페이지 배치를 확인하고, 텍스트를 드래그해 선택한 뒤 해설을 열 수 있습니다.
- 문법은 품사 분석과 규칙을 조합합니다. 길거나 복잡한 문장에서는 일부 구조만 표시될 수 있습니다. 단어 목록에서 표제어를 누르면 사전에 있는 뜻을 품사별로 펼쳐 볼 수 있습니다. 목록은 문장에서 추정한 품사를 앞에 표시합니다.
- 고어 또는 복잡한 어순이 나오면 **질문 복사**를 누르고 쓰던 ChatGPT 대화에 붙여넣으세요. 복사하는 동안 Booklens에서 읽던 화면이 유지됩니다. **질문 보기**에서 선택한 문장과 같은 페이지의 앞뒤 문맥을 먼저 확인할 수 있고, 이 기능에는 API 키가 필요 없습니다.
- 스캔 이미지로만 이루어진 페이지는 PDF 원본에서 볼 수 있습니다. 텍스트 분석에는 글자를 선택할 수 있는 PDF가 필요합니다. 다단 편집 PDF는 읽기 모드의 줄 순서가 원본과 다를 수 있습니다.
- PDF와 해설은 브라우저에서 처리합니다. 단어장과 읽던 페이지는 같은 기기의 같은 브라우저에 저장됩니다. PDF 파일은 다시 열어야 합니다.

## 사용한 공개 자료

- PDF 렌더링 및 추출에 PDF.js 6.5.438을 사용했습니다. 배포 파일과 라이선스는 `docs/assets/pdfjs/`에 있습니다. [PDF.js](https://github.com/mozilla/pdf.js)
- 영어 품사 분석에 Compromise 14.17.0을 사용했습니다. 배포 파일과 MIT 라이선스는 `docs/assets/compromise/`에 있습니다. [Compromise](https://github.com/spencermountain/compromise)
- Open English-Korean Dictionary의 한국어 뜻과 한국어 위키낱말사전의 품사별 뜻을 사용했습니다. 사전 데이터는 CC BY-SA 4.0을 따릅니다. [사전 원본과 라이선스](docs/assets/dictionary/ATTRIBUTION.md)
