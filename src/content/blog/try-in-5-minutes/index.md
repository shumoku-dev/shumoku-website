---
title: "Shumokuを5分で試す"
description: "Shumoku Server 0.3.0をDockerで起動してサンプルのネットワーク図を開き、手で書いたYAMLから家のネットワーク図を描きます。"
published: "2026-12-02"
category: usecase
tags: [advent-calendar-2026]
authors: [akitoshi]
image: "./images/cover-5min.webp"
imageAlt: "Shumoku 5分で試す。光回線、ルーター、スイッチ、PC、NAS、Wi-Fiが線でつながったパステルのイラスト"
draft: false
---

この記事は、[Shumoku Advent Calendar 2026](https://qiita.com/advent-calendar/2026/shumoku)の2日目の記事です。

1日目は0.3.0で何が変わったかを書きました。今日は、実際に手元で動かしてみるところまでです。Dockerが入っていれば5分くらいで終わります。

## 起動する

まず、管理者のパスワードを用意します。パスワードはファイルに書いて、コンテナに渡します。

```bash
install -d -m 700 .shumoku
openssl rand -base64 32 > .shumoku/admin-password
chmod 600 .shumoku/admin-password
```

次に起動します。`DEMO_MODE=true` を付けると、サンプルのネットワークが入った状態で立ち上がります。

```bash
docker run -d --name shumoku -p 8080:8080 -v shumoku-data:/data \
  -v "$PWD/.shumoku/admin-password:/run/secrets/shumoku_admin_password:ro" \
  -e SHUMOKU_BOOTSTRAP_ADMIN_PASSWORD_FILE=/run/secrets/shumoku_admin_password \
  -e DEMO_MODE=true \
  ghcr.io/konoe-akitoshi/shumoku:0.3.0
```

Dockerで動かすと外からつながる状態で起動するので、初回起動のときは管理者のパスワードが必須です。渡さずに起動すると「管理者の認証が設定されていない」というエラーで止まります。パスワードは初回起動のときにDBに保存されて、2回目以降はそれを使います。

## サンプルを見る

`http://localhost:8080` を開いて、さっき作ったパスワードでログインします。パスワードは `cat .shumoku/admin-password` で見られます。

Topologiesに「Sample Network」が入っているので開きます。

![Shumokuの画面で開いたSample Network。2回線のISPとHAのルーター、ファイアウォールの下に、DMZとキャンパスのスイッチやAPが並び、線が通信量の色で塗られている](./images/sample-ui.webp)

DEMO_MODEでは、線の色が通信量っぽく変わります。左下の凡例が色と使用率の対応です。これは本物のデータではなく、デモ用のそれっぽい値です。本番ではZabbixなどのソースから取ってきた通信量で色が付きます。

## 自分のネットワークを描く

サンプルを眺めたら、次は自分の家のネットワークを描いてみます。いちばん手軽なのは、YAMLを手で書く「Manual」のソースです。

まず、Topologiesで「Add Topology」を押して、トポロジーを1つ作ります（例: Home Network）。

次に、Data Sourcesで「Add Data Source」を押して、Manualを選び、名前を付けて作ります。

![Add Data Sourceのダイアログ。Manual、SNMP、NetBox、Zabbix、Prometheusなどのソースの種類が並ぶ](./images/add-source.webp)

作ったトポロジーを開いて、右上の「Sources」を押します。Topology Sourcesの「Add」で、さっきのソースを追加します。

![トポロジーのSourcesパネル。Topology SourcesにManualのソース「Home YAML」が追加されている](./images/topology-sources.webp)

最後に、Data Sourcesに戻ってソースを開き、YAMLを書いて「Save Changes」を押します。保存すると、すぐ図に反映されます。

![Manualのソースの編集画面。YAMLの欄にノードの定義が書かれている](./images/yaml-editor.webp)

ここで書いたYAMLはこれです。

```yaml
nodes:
  - id: isp
    label: 光回線
    type: internet
  - id: router
    label: ルーター
    type: router
  - id: switch
    label: スイッチ
    type: l2-switch
  - id: ap
    label: Wi-Fi
    type: access-point
  - id: nas
    label: NAS
    type: server
  - id: pc
    label: デスクトップPC
    type: server
links:
  - endpoints: [{ node: isp }, { node: router, port: wan }]
    speed: 10G
  - endpoints: [{ node: router, port: lan1 }, { node: switch, port: port1 }]
    speed: 10G
  - endpoints: [{ node: switch, port: port2 }, { node: ap }]
    speed: 2.5G
  - endpoints: [{ node: switch, port: port3 }, { node: nas }]
    speed: 10G
  - endpoints: [{ node: switch, port: port4 }, { node: pc }]
    speed: 1G
```

こうなります。

![YAMLから描いた図。いちばん上に光回線、その下にルーター、スイッチ、さらにその下にデスクトップPC、NAS、Wi-Fi](./images/home-network.webp)

座標はどこにも書いていません。`type: internet` のノードが外側なので、それがいちばん上に来て、そこから下にぶら下がっていきます。（このあたりの話は1日目に書きました）

YAMLで覚えておくのはこれくらいです。

- `nodes` に機器を書く。`type` は `internet`、`router`、`firewall`、`l3-switch`、`l2-switch`、`access-point`、`server` など
- `links` の `endpoints` に両端を書く。ポートが分からなければ `node` だけでいいです
- `speed` を書くと線の太さが変わります

できた図は、右上の「Export」からSVGで書き出せます。

## NetBoxを使っている人は

手で書くのは家くらいの規模までにしておいて、NetBoxを使っているなら、Data SourcesでNetBoxを追加すればそこから描けます。こっちの話は別の日に書きます。

## 片付け

試し終わったら、コンテナとボリューム、パスワードのファイルを消しておきます。

```bash
docker rm -f shumoku
docker volume rm shumoku-data
rm -r .shumoku
```

## おわりに

ということで、5分で試す話でした。

自分の家のネットワークを描いてみたら、ぜひアドベントカレンダーに書いてください！！ 空いている日なら、過ぎた日付にも書けます。

https://qiita.com/advent-calendar/2026/shumoku

うまく描けなかったときは、YAMLを付けて[GitHubのIssue](https://github.com/konoe-akitoshi/shumoku/issues)や[Discord](https://discord.gg/dyYbEsDZYr)で教えてもらえると助かります。
