---
title: "ZabbixとShumokuを連携してみた"
description: "Zabbix 8.0のAPIトークンをShumoku Server 0.3.0に登録して、通信量と障害をネットワーク構成図に重ねます。作っている側から、ZabbixのAPIをどう読んでいるか、負荷はどのくらいかも書きます。"
published: "2026-12-18"
category: usecase
tags: [advent-calendar-2026]
authors: [akitoshi]
image: "./images/cover-zabbix.webp"
imageAlt: "Shumoku Zabbixと連携してみた。被覆がめくれて緑・黄・赤が見える太いケーブルに、Zabbixのロゴと「FROM ZBX / TO SMK」と書かれた荷札が結んであるイラスト"
---

この記事は、[Zabbix Advent Calendar 2026](https://qiita.com/advent-calendar/2026/zabbix)と[Shumoku Advent Calendar 2026](https://qiita.com/advent-calendar/2026/shumoku)の18日目の記事です。

Zabbixのカレンダーから来た方ははじめまして。akitoshiです。Shumokuというネットワーク構成図のOSSを作っています。

Zabbixの方に声をかけてもらって、今年はZabbixのカレンダーにも参加しています。

今日は題のとおり、ZabbixとShumokuをつないで、Zabbixが集めている通信量と障害を図に重ねるところまでをやります。

自分はこの連携を作っている側なので、手順のほかに、ZabbixのAPIをどう読んでいるか、Zabbixにどのくらい負荷をかけるか、これまでの開発でどこを直してきたかも書きます。

## 先に結果

Zabbixが集めている通信量で、図の線に色が付きます。

![Zabbixの通信量で色が付いた図。ルーターとスイッチの間は黄色、スイッチとNASの間は赤、Wi-FiとデスクトップPCへの線は緑](./images/traffic.webp)

障害が上がると、ダッシュボードの一覧に出て、図の上でその機器が強調されます。

![ダッシュボード。左の図でNASが強調され、右のAlertsに「Linux: No SNMP data collection」が出ている](./images/dashboard.webp)

## Zabbixを運用している方へ、先に答え

Zabbixに外のツールをつなぐときに気になることを、先にまとめます。くわしくは後ろに書きます。

| 知りたいこと | 答え |
| --- | --- |
| Zabbix側で変えるもの | ユーザーとAPIトークンを1つ足すだけ。テンプレートもアイテムも、そのままです |
| 権限 | 読み取りだけ。許可するAPIのメソッドは5つです |
| 負荷 | 今回の5台で、APIの呼び出しが1分に26回前後。機器の数に比例します。間隔は変えられます |
| バージョン | 6.4以降。つないで確かめているのは7.0と8.0です |
| テンプレート | 標準のSNMPテンプレートの通信量アイテムを、そのまま読みます |
| 図はどこから来るか | 手で書いたYAML、NetBox、SNMP。今回はYAMLです |

## ShumokuとZabbixの関係

Shumokuは、NetBoxやSNMP、手で書いたYAMLからネットワーク構成図を描いて、その上に通信量とアラートを重ねるOSSです。セルフホストで動きます。

監視はしません。機器に問い合わせるのはZabbixで、ShumokuはZabbixのAPIから「いまの値」と「いま開いている障害」を読んで、図に重ねるだけです。Zabbixに書き込むこともありません。

Zabbixのマップとの違いは、配置を手で置かないことです。機器と線を渡すと、配置はShumokuが決めます。機器が増えても、図を並べ直す作業がありません。

Zabbixのプラグインは、いちばん古いプラグインのひとつです。今年の1月にデータソースのしくみを入れた日に、NetBoxと一緒に入りました。それからJANOG57・JANOG58のNOCや、Inter BEE 2026のINTER BEE MoIPで使う中で、手を入れつづけています。

## 今回の環境

- Zabbix 8.0.0（公式のDockerイメージ）
- Shumoku Server 0.3.0
- 監視対象は、検証用に立てたLinuxのコンテナ5台（ルーター、スイッチ、Wi-Fi、NAS、PCの役）。snmpdを動かして、テンプレートは「Linux by SNMP」を付けています

実機ではありません。コンテナどうしでiperf3を流して、通信量を作っています。

Shumoku Serverの起動は[2日目の記事](/ja/blog/try-in-5-minutes)に書きました。Dockerでコンテナを1つ立てて、ブラウザでYAMLを貼ると図が出る、というところまでです。今日はその続きで、2日目に描いた家のネットワークの図にZabbixをつなぎます。

## Zabbix側：読み取り専用のトークンを作る

Shumokuが呼ぶAPIは次の6つです。全部、読み取りです。

| メソッド | 用途 |
| --- | --- |
| `apiinfo.version` | 接続テスト（認証なし） |
| `host.get` | ホストの一覧と状態 |
| `hostgroup.get` | ホストグループの一覧 |
| `item.get` | 通信量と死活のアイテム |
| `problem.get` | 開いている障害 |
| `event.get` | 障害のホストと、解決済みの障害 |

なので、Adminのトークンを渡す必要はありません。専用のユーザーを作って、読める範囲をしぼります。

1. Users → User groupsでグループを作り、図に出したいホストグループに「Read」の権限を付ける
2. Users → User rolesでロールを作る（下に書きます）
3. Users → Usersでユーザーを作り、1のグループと2のロールを付ける
4. Users → API tokensで、そのユーザーのトークンを作る

### ロールでAPIを許可する

ロールには注意が要ります。標準の「User role」を付けたユーザーのトークンでAPIを呼ぶと、こう返ってきます。

```text
No permissions to call "host.get".
```

今回の8.0.0（公式のDockerイメージ）では、標準の「User role」と「Admin role」は「Access to API」がオフになっていました。

そこで、ロールを新しく作って、APIを許可します。User typeは「User」のままで大丈夫です。「Access to API」をEnabledにして、Allow listに上の表の5つ（`apiinfo.version` 以外）を入れます。

![ZabbixのUser rolesの編集画面。Access to APIがEnabledで、Allow listにhost.get、hostgroup.get、item.get、problem.get、event.getが入っている](./images/zabbix-role.webp)

これで、このトークンでできるのは「許可したホストグループを、この5つのメソッドで読む」だけになります。Shumokuに要るのは、この5つだけです。

## Shumoku側：データソースを追加する

Data Sourcesで「Add Data Source」を押して、Zabbixを選びます。入れるのは名前、ZabbixのURL、さっきのAPIトークンの3つです。

URLはShumoku Serverから届くアドレスにします。Dockerで動かしているなら、コンテナの中から見たアドレスです。自己署名の証明書を使っている場合は「Skip TLS verification」にチェックを入れます。

> [!NOTE]
> 一覧の「Connected」は、Zabbixに届いてバージョンが返ってきた、という意味です。接続テストで呼ぶのは認証のいらない `apiinfo.version` だけで、トークンが正しいかまでは見ていません。トークンが効いているかは、あとで出てくるMappingの画面にホストが並ぶかどうかで確かめてください。

## 図にZabbixを付ける

2日目に作ったトポロジーを開いて、右上の「Sources」を押します。「Metrics Sources」の「Add」で、いま作ったZabbixを選びます。

上の「Topology Sources」は図の形のもと、下の「Metrics Sources」は図に重ねる値のもとです。今回は、形は手で書いたYAML、値はZabbixです。

YAMLは2日目のものから、線のポートの名前だけ変えました。Zabbixのインターフェース名（`eth1` など）に合わせています。機器のほうは2日目のままで、ラベルは「ルーター」「スイッチ」「Wi-Fi」「NAS」「デスクトップPC」です。

```yaml
links:
  - endpoints: [{ node: isp }, { node: router, port: wan }]
    speed: 10G
  - endpoints: [{ node: router, port: eth1 }, { node: switch, port: eth1 }]
    speed: 1G
  - endpoints: [{ node: switch, port: eth2 }, { node: ap, port: eth1 }]
    speed: 1G
  - endpoints: [{ node: switch, port: eth3 }, { node: nas, port: eth1 }]
    speed: 1G
  - endpoints: [{ node: switch, port: eth4 }, { node: pc, port: eth1 }]
    speed: 1G
```

台数が多いと、YAMLを手で書くのは現実的ではありません。図の形はNetBoxやSNMPから作ることもできます。その場合も、Zabbixの付け方はここから先と同じです。

この時点では、まだ何も起きません。線は灰色のままです。

## 機器とホストを対応付ける

図の機器がZabbixのどのホストなのかを、Shumokuはまだ知りません。これを教えるのがMappingです。

右上の「Composition」を押して、「Mapping」を開きます。「Nodes」のタブで「Auto-map」を押します。

![Mappingの画面。Auto-mapped 5 of 6 nodesと出て、ルーター、スイッチ、Wi-Fi、NAS、デスクトップPCにZabbixのホストが選ばれている](./images/map-nodes.webp)

6台のうち5台が対応付きました。残りの1台は「光回線」で、Zabbixにいないので合っています。

Auto-mapは、まず管理IPなどの手がかりが一致するものを探します。なければ、図の機器の名前とZabbixのホスト名を見比べます。ホスト名と表示名のどちらでも合います。今回のYAMLにはIPを書いていないので、5台とも名前で決まりました。Zabbixの表示名が、図のラベルと同じ「ルーター」などになっているからです。

名前が合わなかった機器は、右のプルダウンから手で選べます。

対応が付くと、機器の右上に死活の丸が付きます。pingのアイテム（`icmpping`）があればその値で、なければ「5分以内に新しい値が来ているか」で決めています。

次に「Links」のタブで、もう一度「Auto-map」を押します。

![Linksのタブ。Auto-mapped 4 of 5 linksと出て、線に色が付いている](./images/map-links.webp)

こちらは、線の両端のポート名と、Zabbixのインターフェースの名前を見比べます。Zabbixの側は、通信量のアイテムから読みます。「Linux by SNMP」のテンプレートだと、こういうアイテムです。

```text
Interface eth1(): Bits received    net.if.in[ifHCInOctets.2]
Interface eth1(): Bits sent        net.if.out[ifHCOutOctets.2]
```

この `eth1` と、YAMLの `port: eth1` が合えば対応が付きます。

1本の線に対して読むのは、片方の端のインターフェースだけです。両端がZabbixにいる必要はありません。スイッチだけ監視していて、その先のPCは監視していない、という線でも色が付きます。

## 通信量が色になる

図に戻ると、線に色が付いています。線にカーソルを合わせると、数字が出ます。

![スイッチとデスクトップPCの間の線にカーソルを合わせたところ。In 150.4 Mbps、Out 150.4 Mbps、In 16.0%、Out 16.0%と出ている](./images/tooltip.webp)

もとになっているのは、Zabbixのこの値です。スイッチのLatest dataを「Bits」でしぼったものです。

![ZabbixのLatest data。スイッチのeth1は300.81 Mbps、eth2は80.22 Mbps、eth3は802.17 Mbpsと出ている](./images/zabbix-latest.webp)

流している量と色を並べると、こうです。

| 線 | 流している量 | 線の速度 | 色 |
| --- | --- | --- | --- |
| ルーター — スイッチ | 300Mbps | 1G | 黄（50%以下） |
| スイッチ — Wi-Fi | 80Mbps | 1G | 緑（25%以下） |
| スイッチ — NAS | 800Mbps | 1G | 赤（90%以下） |
| スイッチ — デスクトップPC | 150Mbps | 1G | 緑（25%以下） |

色を決めているのは、受信と送信の大きいほうを線の速度で割った割合です。端数は切り上げます。150.4Mbpsが15%ではなく16%と出ているのは、そのためです。

計算のしかたは、こうなっています。

- **線の速度はZabbixから読みません。** YAMLの `speed`（NetBoxなら回線の速度）を使います。書いていない線は1Gとして計算するので、10Gの線に `speed` を書き忘れると、実際より混んで見えます。Mappingの画面で、線ごとに上書きもできます。
- **Zabbixの値をそのままbpsとして使います。** 「Bits received」のように、bpsに直してあるアイテムが前提です。標準のテンプレートなら、そうなっています。
- **5分より古い値は捨てます。** Zabbixは機器に届かなくなっても最後の値を持ちつづけるので、そのまま使うと、落ちた線が混んだ色のまま残ります。古い値の線は灰色に戻します。

## 障害はダッシュボードに出る

アラートは、いまのところトポロジーの画面には出ません。ダッシュボードに出します。

Dashboardsでダッシュボードを作って、「Topology」と「Alerts」のウィジェットを並べます。Alertsのほうでは、データソースにZabbixを選びます。最初に載せた2枚目の画面が、これです。

NASのコンテナを止めると、数分でZabbixに障害が上がって、Shumokuにも出ます。右の一覧に出ているのは、Zabbixでいま開いている障害です。左の図では、その障害のホストに対応付けた機器が強調されます。

機器が強調されるのは、Mappingを済ませたホストだけです。一覧には、対応付けていないホストの障害も出ます。

深刻度は、Shumokuの5段階に読みかえています。ZabbixのWarningは `low`、Averageは `medium`、Highは `high`、Disasterは `critical` です。画面の「1 low」は、Warningが1件という意味です。確認済み（Acknowledge）にした障害も、開いているあいだは出ます。

## Zabbixにかける負荷

ShumokuはZabbixのAPIに定期的に問い合わせます。どのくらいかを、今回の5台で、ZabbixのWebのアクセスログから数えました。

| 状態 | APIの呼び出し |
| --- | --- |
| 図を開いている | 1分に26回前後 |
| だれも見ていない | 1分に15回前後 |

内訳はこうです。

- 通信量と死活は、対応付けた機器1台につき2回と、線の通信量をまとめて1回。5台で11回です。これを図を開いている間は30秒ごと、だれも見ていないときは60秒ごとにやります
- 障害は `problem.get` と `event.get` の2回を、30秒ごとにやります

線が何本あっても、通信量を読むのは1回です。増えるのは機器の数のぶんです。画面を何枚開いても、増えません。Zabbixに聞くのはServerだけで、ブラウザはServerから受け取ります。

間隔は、Settingsの「Polling」で全体を、データソースのページでそのデータソースだけを変えられます。今回のテンプレートは通信量を1分ごとに取っているので、30秒より短くしても新しい値は増えません。機器の数に比例するぶんはまだ残っているので、数百台を1枚の図に入れるなら、間隔を延ばしてください。

## これまでに直してきたこと

Zabbixのプラグインは、現場で使うたびに直してきました。その中から、ZabbixのAPIを使う方の参考になりそうなものを書きます。

### 開いている障害の取り方は、3回直した

1回目は `selectHosts` です。障害の一覧には、どのホストの障害かが要ります。最初は `problem.get` に `selectHosts` を付けていました。`problem.get` にこのパラメーターはないので、エラーになります。

```text
Invalid parameter "/": unexpected parameter "selectHosts".
```

並べ替えも、`clock` は使えず `eventid` だけでした。いまは、`problem.get` で開いている障害を取って、そのIDで `event.get` を呼んでホストを取っています。

2回目は6月です。Alertsに解決済みの障害が出ていました。`event.get` で `value` が1のイベントを取って、それを「いま開いている障害」として扱っていたのが原因です。

Zabbixは、障害が解決すると回復のイベントを別に記録します。もとの障害のイベントは `value` が1のまま残ります。開いているかどうかは、`r_eventid` が `0` かどうかで見るように直しました（[#525](https://github.com/konoe-akitoshi/shumoku/pull/525)）。

3回目は11月、Inter BEEの会期中です。Zabbixには開いている障害がたくさんあるのに、ShumokuのAlertsは0件でした。

`event.get` に「直近1時間」の範囲を付けていたのが原因です。1時間より前に始まった障害は、まだ開いていても返ってきません。障害が起きて1時間たつと、図の強調が消えていました。

いまは、開いている障害は `problem.get` で期間をしぼらずに取ります。期間でしぼるのは、解決済みのものだけです（[#944](https://github.com/konoe-akitoshi/shumoku/pull/944)）。

### 公式のSNMPテンプレートのキー

インターフェースの名前は、最初はアイテムのキーのかっこの中から読んでいました。`net.if.in[eth0]` なら `eth0` です。

ところが、Zabbixの公式のSNMPテンプレートは、キーをこう作ります。

```text
net.if.in[ifHCInOctets.10]
```

かっこの中は、カウンターの名前とインターフェースの番号です。名前ではありません。名前は、アイテム名の「Interface Ethernet10(): Bits received」のほうにしかありません。

これをそのまま読んだ結果、`ifHCInOctets.10` という名前のインターフェースができていました。どのポートとも合わないので、線の対応が付きません。8月に使っている方から報告をもらい（[#696](https://github.com/konoe-akitoshi/shumoku/issues/696)）、Inter BEEでは通信量のアイテム1,098個のうち480個がこの形でした。

いまは、かっこの中が「カウンター名.番号」の形なら、アイテム名のほうから読みます（[#921](https://github.com/konoe-akitoshi/shumoku/pull/921)）。今回の「Linux by SNMP」も、この形のキーです。

### 線の数だけAPIを呼んでいた

負荷の話にも、前があります。7月までは、線1本につき最大2回、毎回APIを呼んでいました。99本の線がある図で、1周期に約200回です。

1周期が終わる前に次の周期が来て、値がなかなか更新されない、という形で表に出ました。アイテムのIDを覚えておいて、値は全部まとめて1回の `item.get` で取るように直しています（[#557](https://github.com/konoe-akitoshi/shumoku/pull/557)）。

アラートを、画面を開いている人の数だけ取りに行っていたのを直したのは、0.3.0です。こちらは[1日目の記事](/ja/blog/server-0-3-0)に書きました。

## うまくいかないとき

対応付けたのに線が灰色のままなら、だいたい次のどれかです。

- **Mappingにホストが並ばない。** トークンが効いていません。ロールのAPIの許可と、ユーザーグループの読み取り権限を見てください
- **機器は付いたのに、線が付かない。** ポート名と、Zabbixのアイテム名に出るインターフェース名が合っていません。Linksのタブのプルダウンに、Zabbixから読めたインターフェースが並ぶので、そこから手で選べます
- **プルダウンにインターフェースが並ばない。** そのホストに、キーが `net.if.in` / `net.if.out`、または `ifHCInOctets` / `ifHCOutOctets`、`ifInOctets` / `ifOutOctets` で始まるアイテムがありません。独自のキーで取っている場合は、いまは読めません
- **付いたのに灰色。** 値が5分より古いか、アイテムが無効か取得不可になっています

バージョンは、APIトークンをAuthorizationヘッダーで送るので、Zabbix 6.4以降が要ります。実際につないで確かめているのは、7.0と8.0です。

## いまの制限

- アラートが出るのはダッシュボードだけです。トポロジーの画面には出ません
- 線の速度はZabbixから読みません。ifSpeedのアイテムがあっても、いまは使っていません
- Zabbixから図の形そのものを作る機能もあります。ホストが機器になって、LLDPの隣接のアイテムが線になります。ただ、LLDP-MIBを `lldp.rem.sysname` などのキーで取り込むテンプレートが要ります。Zabbixの標準のテンプレートには入っていないので、この記事では扱いません

## おわりに

ということで、ZabbixとShumokuを連携してみました。

やることをまとめると、4つです。

1. Zabbixで、APIを許可したロールと読み取り専用のトークンを作る
2. ShumokuのData SourcesにZabbixを追加する
3. トポロジーのMetrics Sourcesに付ける
4. MappingでAuto-mapを2回押す

手元のテンプレートでうまく対応が付かなかったら、アイテムのキーと名前を付けて、[GitHubのIssue](https://github.com/konoe-akitoshi/shumoku/issues)か[Discord](https://discord.gg/dyYbEsDZYr)で教えてください。

Shumokuのアドベントカレンダーは、まだ空いている日があります。Zabbixとつないでみた話も大歓迎です！！

https://qiita.com/advent-calendar/2026/shumoku

---

Zabbix is a registered trademark of Zabbix LLC.
