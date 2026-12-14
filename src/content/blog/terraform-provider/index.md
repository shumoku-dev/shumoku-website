---
title: "ShumokuのTerraform Providerを作ってみた！"
description: "Shumoku Server に2会場の構成図と共通の Zabbix を Terraform で設定し、交流スペースだけ監視の紐付けを外します。AI に会場の追加を頼むとき、plan のどこを確認するかも実例で比べます。"
published: "2026-12-15"
category: development
tags: [advent-calendar-2026]
authors: [csenet]
image: "./images/venues.png"
imageAlt: "Shumoku Server のトポロジー一覧に並んだメインホールと交流スペース"
draft: false
publishTime: "07:00"
---

[Shumoku Advent Calendar 2026](https://qiita.com/advent-calendar/2026/shumoku) の15日目の記事です。

「前回のイベントと同じ構成で」と言われたとき、前回と同じ画面を開いて、同じ設定を一つずつ入れ直すのはつらいですよね。

たとえば、Shumoku Server で会場ごとにネットワーク構成図を作り、それぞれに共通の Zabbix を紐付けるとします。

まず **Topologies → Add Topology** で会場名を入力します。

![Add Topologyで交流スペースと入力したところ](./images/manual.png)

次に、その図の **Sources → Metrics Sources → Add** から、登録しておいた Zabbix を選びます。

![交流スペースのMetrics Sourcesで会場共通 Zabbixを選ぶ画面](./images/add.png)

これで1会場分です。次の会場も、変わるのは名前だけ。選ぶ Zabbix は同じです。

だったら、前回使った会場一覧をそのまま再利用して、今回違うところだけ書き換えたい。たとえば「今回は交流スペースの監視だけ外して、図は残す」なら、会場一覧のその1行を変えるだけで済むとうれしいです。

**どの会場に図を作り、どの図に Zabbix を紐付けるかを、Terraform で宣言的に管理したい。** そう思って、[Shumoku の Terraform Provider](https://github.com/shumoku-dev/terraform-provider-shumoku) を作りました。

## 会場ごとに書くのはこの2行

最終的に、こう書けるようにします。

```hcl
venues = {
  hall   = { name = "メインホール", metrics = true }
  lounge = { name = "交流スペース", metrics = false }
}
```

メインホールと交流スペースの図は両方残す。会場共通の Zabbix からメトリクスを受け取る設定は、メインホールにだけ付ける。これなら、交流スペースの `false` は設定を忘れたわけではないとわかります。

今回は最初に **両方とも `true`** で作ってから、交流スペースだけ `false` にします。気になるのは、Terraform が削除しようとするのが図なのか、Zabbix の接続設定なのか、それとも両者の紐付けだけなのかです。

## そもそも、どこまで管理できる？

Shumoku は、NetBox などの台帳や監視システムの情報からネットワーク構成図を描けるソフトウェアです。Server 上では、構成図の入れ物を「トポロジー」、情報の取得先を「データソース」と呼んでいます。

Provider v0.1.0 で作成・更新・削除できるリソースは次の5種類です。既存の設定を `terraform import` で取り込むこともできます。

| リソース | 管理する設定 | 必要なロール |
| --- | --- | --- |
| `shumoku_topology` | トポロジーの作成と表示名 | User 以上 |
| `shumoku_data_source` | Zabbix や NetBox などの接続設定、メトリクスとアラートの取得間隔 | Admin |
| `shumoku_topology_source` | どの図に何をつなぐか、用途、同期方法、優先順位、オプション | Admin |
| `shumoku_credential` | 機器へのアクセス方法、認証情報、利用するトポロジー | Admin |
| `shumoku_dashboard` | ダッシュボードの名前、ウィジェットの配置を表す JSON | User 以上 |

ここでいう「トポロジーを作る」は、**空の図を1枚用意する**という意味です。図の中のノードやリンク、配置を HCL に書いたり、実機の VLAN を設定したりする機能はありません。Zabbix 側にホストや監視項目を作る機能もありません。

## 検証の準備

今回は空の Server から始めます。使ったのは以下の組み合わせです。

- [Shumoku Server 0.3.1-beta.1](https://github.com/konoe-akitoshi/shumoku/releases/tag/server-v0.3.1-beta.1)（撮影・検証には[β版のリリース候補のソース](https://github.com/konoe-akitoshi/shumoku/commit/abb43d462265acbbeb913ac9cc511ddbd9a2f61c)を使用）
- [Terraform Provider for Shumoku v0.1.0](https://github.com/shumoku-dev/terraform-provider-shumoku/releases/tag/v0.1.0)
- Terraform 1.17.2、macOS、Apple Silicon

Server v0.3.0 には [API トークン機能](https://github.com/konoe-akitoshi/shumoku/pull/949) が入っていないので、バージョンに注意してください。

### Shumoku の API トークンを発行する

管理者で **Settings → API Tokens** を開きます。今回はデータソースの登録と紐付けも行うので、Role に **Admin** を選んで **Issue token** を押します。

![SettingsのAPI Tokensで名前をterraform-event、権限をAdminに設定](./images/token.png)

発行したトークンは一度しか表示されないので、パスワード管理ツールに保存しておきます。新しい作業ディレクトリを作って、以下のように設定します。接続先は自分の検証用 Server に置き換えてください。末尾の `/api` は Provider が付けてくれます。

```zsh
mkdir shumoku-event && cd shumoku-event
export SHUMOKU_ENDPOINT=https://shumoku.example.com
read -rs 'SHUMOKU_TOKEN?Shumoku API token: '
echo
export SHUMOKU_TOKEN
export TF_VAR_zabbix_token=dummy
```

`SHUMOKU_TOKEN` は Terraform が Shumoku に接続するための本物のトークンです。一方、`TF_VAR_zabbix_token` は Shumoku が Zabbix に接続するための値です。

今回は **Shumoku に設定がどう残るか** を確認するので、Zabbix 側にはダミーの値と接続できないローカル URL を使っています。実際の監視データの取得は試していません。

## 2会場と共通の Zabbix を用意する

以下が今回使った `main.tf` の全体です。

```hcl
terraform {
  required_providers {
    shumoku = {
      source  = "shumoku-dev/shumoku"
      version = "= 0.1.0"
    }
  }
}

provider "shumoku" {}

variable "zabbix_token" {
  type      = string
  sensitive = true
}

locals {
  venues = {
    hall   = { name = "メインホール", metrics = true }
    lounge = { name = "交流スペース", metrics = true }
  }
}

resource "shumoku_topology" "venue" {
  for_each = local.venues
  name     = each.value.name
}

resource "shumoku_data_source" "shared" {
  name = "会場共通 Zabbix"
  type = "zabbix"
  config_json = jsonencode({
    url   = "http://127.0.0.1:9"
    token = var.zabbix_token
  })
}

resource "shumoku_topology_source" "metrics" {
  for_each = {
    for key, venue in local.venues : key => venue if venue.metrics
  }

  topology_id    = shumoku_topology.venue[each.key].id
  data_source_id = shumoku_data_source.shared.id
  purpose        = "metrics"
  sync_mode      = "manual"
  options_json   = jsonencode({})
}
```

ポイントは、2か所の `for_each` に渡すものを分けたことです。

- **図を作る側**には会場一覧をそのまま渡します。会場を追加すると、図が1枚増えます。
- **紐付けを作る側**には `if venue.metrics` で絞り込んだ会場だけを渡します。`each.key` が `hall` ならメインホールの ID を使います。

Zabbix の接続先には `for_each` を付けていません。両会場が同じ ID を参照するので、2会場でも接続設定は1件です。

また、`purpose = "metrics"` は監視値を使うための紐付けです。機器やリンクを図に取り込むときは `"topology"` を使います。今回の設定だけで機器が図に並ぶわけではありません。

> `sensitive = true` にしても、Terraform の state や保存した plan に秘密値が残ることがあります。実際の接続情報を使う場合は保存先のアクセス権を制限し、Git には入れないようにしてください。

### まずは何件できるか

検証時は [GitHub Release の手順](https://github.com/shumoku-dev/terraform-provider-shumoku/releases/tag/v0.1.0) で署名とチェックサムを確認し、ローカルミラーから Provider を読み込みました。Registry に掲載される前に試す場合も、リンク先の手順で `TF_CLI_CONFIG_FILE` を設定してください。

```sh
terraform init
terraform validate
terraform plan
```

```text
Plan: 5 to add, 0 to change, 0 to destroy.
```

**図が2枚、接続先が1件、紐付けが2件で合計5件**。想定どおりなので、適用してから管理対象を一覧にしてみます。

```sh
terraform apply
terraform state list
```

```text
shumoku_data_source.shared
shumoku_topology.venue["hall"]
shumoku_topology.venue["lounge"]
shumoku_topology_source.metrics["hall"]
shumoku_topology_source.metrics["lounge"]
```

Server でも見てみます。**Topologies** に会場が2つ並びました。

![Topologiesにメインホールと交流スペースの2枚が並ぶ](./images/venues.png)

**Data Sources** を開くと、会場共通の Zabbix が1件だけあります。接続テストをしていないので、状態は `Unknown` です。

![Data Sourcesには会場共通 Zabbixが1件だけ表示されている](./images/shared.png)

交流スペースの **Sources** を開きます。上の **Topology Sources** は空で、下の **Metrics Sources** に「会場共通 Zabbix」が入っています。

![変更前の交流スペース。Metrics Sourcesに会場共通 Zabbixがある](./images/before.png)

## 交流スペースだけ監視の紐付けを外す

ここで冒頭の変更です。`main.tf` の1行だけを書き換えます。

```diff
  hall   = { name = "メインホール", metrics = true }
- lounge = { name = "交流スペース", metrics = true }
+ lounge = { name = "交流スペース", metrics = false }
```

変更したら、まず計画を確認します。

```sh
terraform plan
```

```text
  # shumoku_topology_source.metrics["lounge"] will be destroyed
  # (because key ["lounge"] is not in for_each map)

Plan: 0 to add, 0 to change, 1 to destroy.
```

見るべきところは `destroy` の件数より、その上のリソース名です。消えるのは **`shumoku_topology_source.metrics["lounge"]`**。交流スペースの図そのものは `shumoku_topology.venue["lounge"]` なので、別のリソースです。

もし `lounge` の行ごと消していたら、図を作る側の `for_each` からもキーが消えます。図を残したいときに、この違いは大きいです。

削除対象が紐付けだけだと確認できたので、適用します。

```sh
terraform apply
```

```text
Apply complete! Resources: 0 added, 0 changed, 1 destroyed.
```

交流スペースの図はそのままで、右下は **No metrics sources configured** に変わりました。

![変更後も交流スペースは残り、Metrics Sourcesだけが空になった](./images/after.png)

一方、メインホールには引き続き「会場共通 Zabbix」が付いています。

![変更後のメインホール。Metrics Sourcesに会場共通 Zabbixが残っている](./images/retained.png)

念のため、適用前後の state で ID も比較しました。

| 対象 | 変更前 | 変更後 |
| --- | ---: | ---: |
| トポロジー | 2 | 2 |
| Zabbix の接続設定 | 1 | 1 |
| メトリクスの紐付け | 2 | 1 |

残った4件はすべて同じ ID でした。もう一度 `terraform plan` を実行しても差分はありません。

```text
No changes. Your infrastructure matches the configuration.
```

ここでわかるのは、Shumoku 上の設定が HCL と一致したことまでです。実際、今回は Zabbix に接続できない設定でも `No changes` になりました。本番なら、ここから先は接続テストと、意図した機器に監視値が出ているかの確認が必要です。

## Terraform と AI、相性がいいなと思ったところ

当日になって「配信ブースも増えたので、メインホールと同じように監視してください」と言われたとします。

ここで AI に会場の設定を頼むなら、僕なら `locals` の会場一覧と、そこを参照している2つの `resource` を渡して、こんなふうにお願いします。

```text
配信ブース（キーは stream）を追加してください。
メインホールと同じ Zabbix で監視します。
交流スペースは図だけ残し、監視は付けないままにしてください。

既存の for_each を使って、main.tf の差分だけ見せてください。
terraform apply は実行しないでください。
```

欲しい変更はこれだけです。

```diff
  venues = {
    hall   = { name = "メインホール", metrics = true }
    lounge = { name = "交流スペース", metrics = false }
+   stream = { name = "配信ブース", metrics = true }
  }
```

この頼み方なら、AI に Shumoku の管理者トークンを渡す必要もありません。既存の設定を例にして差分を書いてもらい、手元で変更内容を確認できます。

```sh
terraform fmt
terraform validate
terraform plan
```

実際にこの変更で出た計画から、作成対象と件数を抜き出しました。

```text
  # shumoku_topology.venue["stream"] will be created
  # shumoku_topology_source.metrics["stream"] will be created

Plan: 2 to add, 0 to change, 0 to destroy.
```

配信ブースの図と、そこに Zabbix を紐付ける設定が1件ずつ。既存の会場には変更がありません。

### 同じ「2件追加」でも、どこに付くかが違う

試しに、配信ブースと交流スペースの `metrics` をわざと逆にしてみました。最初の案は適用していないので、比較の出発点は同じです。

```hcl
venues = {
  hall   = { name = "メインホール", metrics = true }
  lounge = { name = "交流スペース", metrics = true }
  stream = { name = "配信ブース", metrics = false }
}
```

これでも `terraform plan` は通ります。

```text
  # shumoku_topology.venue["stream"] will be created
  # shumoku_topology_source.metrics["lounge"] will be created

Plan: 2 to add, 0 to change, 0 to destroy.
```

あれ、件数は同じですね。でも、2行目が `["lounge"]` です。このまま適用すると、配信ブースには空の図だけができて、さっき外した交流スペースの監視が復活します。

僕が Terraform と AI の相性がいいと思うのは、**AI が書いた1行が、実際にどの会場の何を変えるのか、適用前に確かめられる**ところです。今回なら「図も監視の紐付けも `stream` になっているか？」と、依頼した内容に沿ってレビューできます。

## 検証環境を片付ける

配信ブースの2案はどちらも計画の確認までです。検証用の `main.tf` を2会場の設定に戻し、削除対象が今回作成した4件だけであることを確認して片付けました。

```sh
terraform destroy
```

```text
Destroy complete! Resources: 4 destroyed.
```

検証用の API トークンも忘れずに失効させてください。

## 共用の Zabbix がすでに登録されているとき

Shumoku の「データソース」と Terraform の `data` が両方出てきて、ちょっとややこしいです。

Terraform の `data` は既存の情報を参照するために使います。次の3種類があります。

- `data "shumoku_topology"` で既存の図を ID または名前から探す
- `data "shumoku_data_source"` で登録済みの接続先を ID または名前から探す。秘密を含む接続設定は取得しない
- `data "shumoku_data_source_types"` で利用可能なプラグインと、その設定や同期オプションのスキーマを調べる

たとえば、別チームが Zabbix の接続設定を管理しているなら、次のように参照できます。名前で探す場合は完全一致で1件になる必要があります。

```hcl
data "shumoku_data_source" "shared" {
  name = "会場共通 Zabbix"
}
```

新しい作業ディレクトリで、初回の apply 前に、先ほどの main.tf の `resource "shumoku_data_source" "shared"` を上のブロックに置き換え、紐付け側の参照先も変えます。

```diff
- data_source_id = shumoku_data_source.shared.id
+ data_source_id = data.shumoku_data_source.shared.id
```

`variable "zabbix_token"` と `TF_VAR_zabbix_token` も省けます。紐付けの操作には Shumoku の Admin 権限が必要です。会場の設定を片付けても、共用の接続先自体は削除対象に入りません。

## おわりに

個人的には、クリックする回数が減ること以上に、**「交流スペースだけ監視しない」という判断を、会場一覧の中に残せる**のがうれしいです。プルリクエストに理由を書いておけば、当日になって別の人が設定を見ても、付け忘れかどうかを判断できます。

[日本語の導入ガイド](https://github.com/shumoku-dev/terraform-provider-shumoku/blob/main/README.ja.md) と [リソース別の設定例](https://github.com/shumoku-dev/terraform-provider-shumoku/tree/v0.1.0/examples) も用意しています。すでに Shumoku を使っている方は、まず既存の接続先を `data` で参照して、検証用の図を1枚増やすところから試してみてください。
