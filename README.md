# 国企考试刷题小程序

这是一个纯前端 PWA 刷题应用，上传到静态网站托管后即可在手机浏览器打开，并可添加到主屏幕。

## 功能

- 顺序练习、随机练习
- 错题本、收藏题
- 题库搜索
- JSON 导入题库
- 本地保存练习记录
- 支持添加到手机主屏幕

## 上传到 Netlify

1. 打开 https://app.netlify.com/drop
2. 登录 Netlify。
3. 把本文件夹或 `quiz-miniapp.zip` 拖到页面中。
4. 部署完成后进入 Site settings，把站点名称改成容易记的英文名。
5. 手机打开 Netlify 给出的 HTTPS 地址。

## 添加到主屏幕

- iPhone Safari：打开网址后，点分享按钮，选择“添加到主屏幕”。
- Android Chrome：打开网址后，点右上角菜单，选择“添加到主屏幕”或“安装应用”。

## 题库格式

```json
[
  {
    "tag": "公共基础",
    "question": "这里写题干",
    "options": ["选项 A", "选项 B", "选项 C", "选项 D"],
    "answer": 0,
    "explanation": "这里写解析"
  },
  {
    "tag": "多选",
    "question": "这里写多选题题干",
    "options": ["选项 A", "选项 B", "选项 C", "选项 D"],
    "answer": [0, 2],
    "explanation": "这里写解析"
  }
]
```
