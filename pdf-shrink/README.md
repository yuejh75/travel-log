# PDF 용량 맞추기

PDF를 정한 용량(기본 100MB) 이하로 줄이고, 줄여도 넘치면 페이지 단위로 나누는 웹앱입니다. `index.html`을 브라우저로 열면 됩니다. 파일은 기기 밖으로 나가지 않습니다.

- `index.html`: 화면
- `engine.js`: 읽기, 이미지 재압축, 분할, 저장
- `pdf-lib.min.js`: pdf-lib 1.17.1 (MIT)
- `jpeg-cmyk.js`: CMYK JPEG 해독용 jpeg-js 0.4.4 디코더 (Apache-2.0)

처리하지 않는 것: 암호나 편집 제한이 걸린 PDF, JPEG2000·흑백 팩스 방식 이미지의 재압축(분할은 됨), 분할본의 책갈피와 첨부 파일.
