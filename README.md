# Booklens

영어 원서를 읽다가 문장이 막힐 때, 원문을 보면서 한국어 해설을 확인할 수 있는 웹앱이에요. 영어 PDF에서 문장을 누르면 문법 구조와 주요 단어·표현의 뜻을 보여줘요.

**[Booklens 바로 사용하기](https://daehyeok0618.github.io/booklens/)**

샘플 원서로 바로 체험할 수 있어요. 휴대폰이나 태블릿에서 화면 폭이 좁으면 해설이 아래에서 열려 읽던 자리로 쉽게 돌아갈 수 있어요.

## 읽는 방법

1. **PDF 열기**에서 읽을 원서를 고르거나 **샘플 읽기**를 눌러보세요.
2. **본문에서 궁금한 문장을 누르세요.** 시간절, 관계절, 과거완료 같은 문법이 원문의 어디에 쓰였는지 한국어로 볼 수 있어요.
3. **해설의 단어를 누르세요.** 사전에 있는 여러 뜻을 품사별로 살펴보고, 책갈피를 눌러 예문과 함께 단어장에 담을 수 있어요.

고어나 도치가 어려우면 **질문 복사**를 누르세요. 선택한 문장과 앞뒤 문맥을 함께 복사해 쓰던 ChatGPT 대화에 붙여넣을 수 있어요.

## 해설 예시

> By the time Clara reached the harbor, the last fishing boat had disappeared into the fog.

- **By the time Clara reached the harbor**는 ‘클라라가 항구에 도착할 때쯤’이라는 시간절이에요.
- **had disappeared**는 과거완료예요. 배가 사라진 일이 클라라의 도착보다 먼저 일어났다는 뜻이에요.
- **harbor**를 누르면 ‘항구’ 같은 명사 뜻과 ‘감정을 품다’ 같은 동사 뜻을 볼 수 있어요.

## PDF와 읽기 기록

- 글자를 선택할 수 있는 영어 PDF에서 문장을 분석할 수 있어요. 이미지로 스캔된 페이지는 **PDF 원본**에서 볼 수 있습니다.
- 문법 해설은 품사와 문법 패턴을 바탕으로 만들어져요. 복잡한 문장은 일부 구조만 표시될 수 있습니다.
- PDF 파일은 브라우저에서 처리해요. 단어장과 읽던 페이지는 사용한 브라우저에 저장됩니다.

<details>
<summary>로컬 실행과 배포</summary>

Windows에서는 프로젝트 폴더의 PowerShell에서 이 명령을 실행한 뒤 로컬 주소를 여세요.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\preview.ps1
```

[로컬에서 Booklens 열기](http://127.0.0.1:4173/)

Python이 설치된 환경에서는 `python -m http.server 4173 --bind 127.0.0.1 --directory docs`로도 실행할 수 있어요.

이 저장소의 GitHub Pages는 `main` 브랜치의 `/docs` 폴더를 게시합니다. 복제한 저장소에서 직접 배포하려면 **Settings → Pages → Deploy from a branch**에서 브랜치와 `/docs`를 고르세요. [GitHub Pages 배포 설정](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

</details>

## 사용한 공개 자료

- PDF 읽기에는 PDF.js 6.5.438을 사용합니다. [PDF.js](https://github.com/mozilla/pdf.js)
- 영어 품사 분석에는 Compromise 14.17.0을 사용합니다. [Compromise](https://github.com/spencermountain/compromise)
- 사전은 Open English-Korean Dictionary와 한국어 위키낱말사전 자료를 사용합니다. [사전 출처와 CC BY-SA 4.0 라이선스](docs/assets/dictionary/ATTRIBUTION.md)
