---
title: "ShumokuのTerraform Providerを作ってみた！"
description: "自宅鯖を立て直したら、管理画面で何を設定するんだっけ？ Shumoku の Terraform Provider で自宅の構成図と NetBox・Zabbix の接続設定を作り直してみました。稼働中のデモ環境を terraform import で取り込んだ手順も紹介します。"
published: "2026-12-15"
category: development
tags: [advent-calendar-2026]
authors: [csenet]
image: "./images/home-sources.png"
imageAlt: "自宅ネットワークの構成情報は NetBox、監視値は Zabbix から取得する設定"
draft: false
publishTime: "07:00"
---

[Shumoku Advent Calendar 2026](https://qiita.com/advent-calendar/2026/shumoku) の15日目の記事です。

自宅鯖でいろんなサービスを動かしていると、Docker Compose で起動するところまでは Git で管理していても、そのあと管理画面を開いてポチポチ設定しているものって、意外と多くないですか？

たとえば、自宅鯖を引っ越して [Shumoku Server](https://shumoku.dev/) をまっさらな状態で立ち上げたとします。NetBox と Zabbix は今までのものを使います。

さて、ログインしたあと何を設定するんだっけ？

NetBox と Zabbix の URL と API トークンを入れて、「自宅ネットワーク」という図を作って、そこにさっき登録した2つを紐付けて……。最初に一度やったきりなので、次にやる頃にはだいたい忘れています。

**せっかくなら、起動したあとの設定もコードで管理したい。** ということで、[Shumoku の Terraform Provider](https://github.com/shumoku-dev/terraform-provider-shumoku) を作りました。

## 自宅の構成図をもう一度用意したい

今回、作り直したいのはこの画面の右側です。

![自宅ネットワークの Sources。Topology Sources に NetBox、Metrics Sources に Zabbix が入っている](./images/home-sources.png)

Shumoku はネットワーク構成図に監視値を重ねて表示できます。今回は、**どの機器がどうつながっているかは NetBox から、どれだけ通信しているかは Zabbix から**取得する設定にします。図は1枚ですが、情報の取得先は2つです。

まず空の Shumoku Server にこの設定を作ります。次に、別の空の Server でも同じファイルを使って、管理画面で入力し直さずに済むか試します。

すでに設定済みの方は、後半の [デモ環境](https://demo.shumoku.dev/) の話もぜひ。こちらは今ある図をそのまま Terraform の管理に加えたときの話です。

## そもそも、どこまで管理できる？

Shumoku Server では、構成図の入れ物を「トポロジー」、情報の取得先を「データソース」と呼んでいます。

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

用意するのは、初期セットアップを済ませた検証用の Shumoku Server と、Terraform を実行する手元の端末です。Shumoku Server の起動と管理者の設定までは先に済ませておきます。

今回は自宅の機器に接続せずに試せるよう、NetBox と Zabbix の URL には接続できないローカルアドレス、トークンにはダミーの値を使います。冒頭のスクショで図が空っぽなのもそのためです。

- [Shumoku Server 0.3.1-beta.1](https://github.com/konoe-akitoshi/shumoku/releases/tag/server-v0.3.1-beta.1)（撮影・検証には[β版のリリース候補のソース](https://github.com/konoe-akitoshi/shumoku/commit/abb43d462265acbbeb913ac9cc511ddbd9a2f61c)を使用）
- [Terraform Provider for Shumoku v0.1.0](https://github.com/shumoku-dev/terraform-provider-shumoku/releases/tag/v0.1.0)
- Terraform 1.17.2、macOS、Apple Silicon

Server v0.3.0 には [API トークン機能](https://github.com/konoe-akitoshi/shumoku/pull/949) が入っていないので、バージョンに注意してください。

### Shumoku の API トークンを発行する

管理者で **Settings → API Tokens** を開きます。今回はデータソースの登録と紐付けも行うので、Role に **Admin** を選んで **Issue token** を押します。

![SettingsのAPI Tokensで名前をterraform-home、権限をAdminに設定](./images/home-token.png)

発行したトークンは一度しか表示されないので、パスワード管理ツールに保存しておきます。新しい作業ディレクトリを作って、以下のように設定します。接続先は自分の検証用 Server に置き換えてください。末尾の `/api` は Provider が付けてくれます。

```zsh
mkdir shumoku-home && cd shumoku-home
export SHUMOKU_ENDPOINT=https://shumoku.example.com
read -rs 'SHUMOKU_TOKEN?Shumoku API token: '
echo
export SHUMOKU_TOKEN
export TF_VAR_netbox_token=dummy
export TF_VAR_zabbix_token=dummy
```

トークンが3つ出てきますが、使う場所が違います。

| 環境変数 | 誰がどこに接続するか | 今回の値 |
| --- | --- | --- |
| `SHUMOKU_TOKEN` | Terraform → Shumoku Server | いま発行したトークン |
| `TF_VAR_netbox_token` | Shumoku Server → NetBox | `dummy` |
| `TF_VAR_zabbix_token` | Shumoku Server → Zabbix | `dummy` |

> 実際の接続情報を使う場合は、`sensitive = true` を指定しても state や保存した plan に秘密値が残ることがあります。バックアップも含めてアクセス権を制限し、Git には入れないようにしてください。

## 管理画面でやっていたことを main.tf に書く

管理画面の操作と見比べるとこんな感じです。

| 画面での操作 | リソース | 件数 |
| --- | --- | ---: |
| Topologies で「自宅ネットワーク」を作る | `shumoku_topology` | 1 |
| Data Sources に NetBox と Zabbix を登録する | `shumoku_data_source` | 2 |
| 図の Sources でそれぞれの用途を指定する | `shumoku_topology_source` | 2 |

先ほど作ったディレクトリに、以下の内容で `main.tf` を保存します。少し長いので、まずは最後の2つのブロックを見てみてください。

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

variable "netbox_token" {
  type      = string
  sensitive = true
}

variable "zabbix_token" {
  type      = string
  sensitive = true
}

resource "shumoku_topology" "home" {
  name = "自宅ネットワーク"
}

resource "shumoku_data_source" "netbox" {
  name = "NetBox"
  type = "netbox"
  config_json = jsonencode({
    url   = "http://127.0.0.1:9/netbox"
    token = var.netbox_token
  })
}

resource "shumoku_data_source" "zabbix" {
  name = "Zabbix"
  type = "zabbix"
  config_json = jsonencode({
    url   = "http://127.0.0.1:9/zabbix"
    token = var.zabbix_token
  })
}

resource "shumoku_topology_source" "netbox" {
  topology_id    = shumoku_topology.home.id
  data_source_id = shumoku_data_source.netbox.id
  purpose        = "topology"
  sync_mode      = "manual"
  options_json   = jsonencode({})
}

resource "shumoku_topology_source" "zabbix" {
  topology_id    = shumoku_topology.home.id
  data_source_id = shumoku_data_source.zabbix.id
  purpose        = "metrics"
  sync_mode      = "manual"
  options_json   = jsonencode({})
}
```

どちらも `topology_id` が `shumoku_topology.home.id` です。これで同じ図に紐付きます。違うのは、どこから何を取ってくるかです。

- NetBox は `purpose = "topology"`。機器やリンクを取り込む **Topology Sources** に入ります。
- Zabbix は `purpose = "metrics"`。監視値を取得する **Metrics Sources** に入ります。

URL やトークンは接続先にだけ書いて、図からはその ID を参照します。Server を立て直すたびに ID が変わっても、ここを書き換える必要はありません。

## まずは1台目に設定してみる

検証では [v0.1.0 の配布手順](https://github.com/shumoku-dev/terraform-provider-shumoku/releases/tag/v0.1.0) に沿って用意したローカルミラーを使いました。同じ方法で試す場合は、先に手順に従って `TF_CLI_CONFIG_FILE` を設定してください。

```sh
terraform init
terraform validate
terraform plan
```

```text
Plan: 5 to add, 0 to change, 0 to destroy.
```

図が1枚、接続先が2件、紐付けが2件。先ほどの表と同じ5件なので、`terraform apply` で適用します。

![Topologies に自宅ネットワークが1枚だけ表示されている](./images/home-topology.png)

**Data Sources** にも NetBox と Zabbix が並びました。接続テストはしていないので、どちらも `Unknown` です。

![Data Sources に NetBox と Zabbix が登録されている](./images/home-data.png)

## もう一度、まっさらな Server で試す

ここからが本題です。1台目のデータを残して、データディレクトリを新しくした Shumoku Server を立ち上げました。引っ越し先だと思ってください。

今回はローカルに state を保存しています。1台目の state と混ざらないように、`shumoku-home` から別のディレクトリに **`main.tf` だけ**コピーします。もとの state は残しておきます。

```zsh
mkdir ../shumoku-home-new
cp main.tf ../shumoku-home-new/
cd ../shumoku-home-new
```

新しい Server で初期セットアップを済ませて、もう一度 API トークンを発行します。同じシェルなら NetBox と Zabbix の環境変数はそのままです。接続先とトークンだけ、新しい Server のものに切り替えます。

```zsh
export SHUMOKU_ENDPOINT=https://new-shumoku.example.com
read -rs 'SHUMOKU_TOKEN?New Shumoku API token: '
echo
export SHUMOKU_TOKEN

terraform init
terraform validate
terraform plan
```

新しい Server に対する作成が5件だけであることを確認して、`terraform apply`。そのあと、もう一度 `terraform plan` を実行しました。

| 確認したこと | 1台目 | 作り直した Server |
| --- | --- | --- |
| 初回の plan | 5件追加 | 5件追加 |
| apply | 5件作成 | 5件作成 |
| 適用後の plan | 差分なし | 差分なし |

5件とも ID は変わりました。では、図の **Sources** を開いてみます。

![2台目の自宅ネットワークでも上段に NetBox、下段に Zabbix が入っている](./images/home-rebuilt.png)

冒頭と同じですね。NetBox は上の **Topology Sources** に、Zabbix は下の **Metrics Sources** に入っています。2台目で管理画面から接続先を登録したり、図を作ったりする必要はありませんでした。

今回再現できたのは **図の入れ物と、どこから何を取得するかという設定** です。データベースのバックアップから図の編集内容や履歴を復元したわけではありません。実際に使うときは、URL とトークンを実環境の値に替えて、接続テスト、NetBox の同期、対象機器への監視値の表示まで確認してください。

検証を終えたら、検証用の API トークンはそれぞれの Server で失効させておきます。

## すでに管理画面で設定してある場合は？

自宅の Shumoku にすでに Zabbix が登録されている場合、同じ接続先をもう1つ作る必要はありません。今後どこで設定を変更したいかで、やり方が変わります。

### 接続先は管理画面で管理して、図から参照する

Terraform の `data` を使います。たとえば登録名が「Zabbix」なら、初回の適用前に `resource "shumoku_data_source" "zabbix"` を次のブロックに置き換えます。名前で探す場合は完全一致で1件になる必要があります。

```hcl
data "shumoku_data_source" "zabbix" {
  name = "Zabbix"
}
```

紐付け側の参照にも `data.` を付けます。

```diff
-  data_source_id = shumoku_data_source.zabbix.id
+  data_source_id = data.shumoku_data_source.zabbix.id
```

これなら Zabbix のトークンを Terraform に渡す必要もないので、`variable "zabbix_token"` と `TF_VAR_zabbix_token` は省けます。すでに Terraform で作成したリソースの定義をそのまま消すと削除が計画されるので、ここは新しく管理を始める場合の例です。

## 動いているデモ環境を terraform import で取り込む

一方、接続先も含めて今後は Terraform で変更したい場合はどうでしょう。実際に [Shumoku のデモ環境](https://demo.shumoku.dev/) でやってみました。

デモも自宅の例と同じく、NetBox から機器やリンクを取り込み、Zabbix の監視値を重ねています。ただし、こちらにはすでに `demo` という図があり、接続先も紐付けも設定済みです。今度のゴールは **5件を取り込んで、最初の plan で追加も変更も削除もゼロにすること** です。

そこで使うのが `terraform import` です。たとえば、手元の `main.tf` にこう書きます。

```hcl
resource "shumoku_topology" "demo" {
  name = "demo"

  lifecycle {
    prevent_destroy = true
  }
}
```

この時点では、Terraform はまだ Shumoku 上のどの図が `shumoku_topology.demo` なのか知りません。`import` で既存の図の ID を渡すと、その対応関係が state に記録されます。ノードやリンクは引き続き NetBox から取り込みます。

### 図は1枚、取り込む設定は5件

今回は接続先も自分たちで管理するので、前節で使った参照用の `data` の代わりに `resource` を使います。自宅の検証用とは別のディレクトリに、既存の設定に合わせて次の5件を定義しました。

| Terraform 上の名前 | デモでの役割 |
| --- | --- |
| `shumoku_topology.demo` | 既存の図 `demo` |
| `shumoku_data_source.netbox` | NetBox への接続設定 |
| `shumoku_data_source.zabbix` | Zabbix への接続設定 |
| `shumoku_topology_source.netbox` | NetBox から機器とリンクを取り込む紐付け |
| `shumoku_topology_source.zabbix` | Zabbix の監視値を重ねる紐付け |

たとえば最後の1件はこうです。図も接続先も、先ほどの表にあるリソースを参照しています。

```hcl
resource "shumoku_topology_source" "zabbix" {
  topology_id    = shumoku_topology.demo.id
  data_source_id = shumoku_data_source.zabbix.id
  purpose        = "metrics"
  sync_mode      = "manual"

  lifecycle {
    prevent_destroy = true
  }
}
```

デモでは、移行中に削除や作り直しを含む計画が出たら止まるように、5件すべてに `prevent_destroy` を付けました。この設定は `resource` ブロックごと消すと効かなくなるので、その点には注意してください。

### 紐付けにはどの ID を渡す？

少し紛らわしいのが、**Zabbix の接続先と、図に Zabbix を紐付けた設定には、それぞれ別の ID がある**ことです。

デモではスクリプトで Shumoku の API を順に呼びました。

1. `GET /api/topologies` で名前が `demo` の図の ID を調べる。
2. `GET /api/datasources` で名前と種類から NetBox と Zabbix の接続先の ID を調べる。
3. `GET /api/topologies/{図のID}/sources` で、その図の紐付けを調べる。

3つ目の応答から Zabbix に関係する項目だけを抜き出すと、こんな形です。ID は説明用に置き換えています。

```json
[
  {
    "id": "link-zabbix",
    "topologyId": "map-demo",
    "dataSourceId": "source-zabbix",
    "purpose": "metrics"
  }
]
```

`dataSourceId` と `purpose` で対象を絞り、1件に決まることを確認します。接続設定を取り込むときは `source-zabbix`、紐付けを取り込むときは **図の ID と紐付け自身の `id`** をスラッシュでつないだ `map-demo/link-zabbix` を使います。

スクリプトが実行した処理をコマンドにすると、次のようになります。自分の環境で試す場合は、先に5件分の HCL（上のコードは抜粋です）と接続情報を用意し、各 ID を実際の値に置き換えてください。

```sh
terraform init
terraform import shumoku_topology.demo map-demo
terraform import shumoku_data_source.netbox source-netbox
terraform import shumoku_data_source.zabbix source-zabbix
terraform import shumoku_topology_source.netbox map-demo/link-netbox
terraform import shumoku_topology_source.zabbix map-demo/link-zabbix

terraform state list
terraform plan
```

> 接続設定を取り込むと、既存の API トークンなどが state に含まれることがあります。取り込む前に state とバックアップの保存先やアクセス権を確認しておきましょう。

### 最後に確認したかったのは、何も変わらないこと

取り込みの予行演習では、模擬環境で NetBox と Zabbix の接続設定に更新差分が出ました。原因は、以前のセットアップスクリプトが書いた JSON と、HCL の `jsonencode` が出力した JSON でキーの順番や空白が違っていたことです。たとえば Zabbix では、既存の表記に合わせて次のように書くと差分が消えました。URL は例示用です。

```hcl
resource "shumoku_data_source" "zabbix" {
  name = "Zabbix"
  type = "zabbix"
  config_json = chomp(<<-JSON
    {"url": "https://zabbix.example.com", "token": ${jsonencode(var.zabbix_token)}}
  JSON
  )

  lifecycle {
    prevent_destroy = true
  }
}
```

以前のスクリプトと同じ順序で `url` と `token` を書き、`chomp` で末尾の改行を取り除いています。トークンの値は `jsonencode` に渡して、引用符などをエスケープします。これは今回の移行で必要だった工夫です。新規作成なら、前半のようにオブジェクト全体を `jsonencode` に渡すほうが簡単です。

実際のデモでは、バックアップを取って Shumoku Server を `0.3.0-beta.4` から `0.3.1-beta.1` に更新し、Terraform 専用の API トークンを発行しました。5件の取り込み直後と、接続し直した後の2回、`terraform plan` の結果はどちらもこうでした。

```text
No changes. Your infrastructure matches the configuration.
```

デモ環境の移行はここまでです。`terraform apply` は一度も実行していません。図も接続先も紐付けも元の ID のままで、NetBox と Zabbix は両方とも接続済みでした。

## OpenTofu でも同じ設定を使える？

[OpenTofu](https://opentofu.org/) 1.13.0 でも、自宅の例の `main.tf` をそのまま使ってみました。

ひとつ違ったのは、Provider の入手方法です。2026年12月14日時点では、OpenTofu Registry に[Provider 本体](https://github.com/opentofu/registry/issues/7142)と[署名鍵](https://github.com/opentofu/registry/issues/7143)を申請中で、通常の `tofu init` では Provider が見つかりませんでした。

そこで、[v0.1.0 の配布手順](https://github.com/shumoku-dev/terraform-provider-shumoku/releases/tag/v0.1.0) に沿って、署名とチェックサムを確認した ZIP をローカルミラーに置きました。リンク先の手順は Terraform と OpenTofu の両方のディレクトリを作ってくれます。macOS の Apple Silicon で OpenTofu が読みに行くのはこちらです。

```text
mirror/registry.opentofu.org/shumoku-dev/shumoku/
└── terraform-provider-shumoku_0.1.0_darwin_arm64.zip
```

OpenTofu 用の `TF_CLI_CONFIG_FILE` を設定し、Terraform の検証とは別の空の Server と新しい作業ディレクトリを用意します。前半と同じように、その Server の接続先とトークン、NetBox と Zabbix のダミー値を設定して実行しました。

```sh
tofu init
tofu validate
tofu plan
tofu apply
tofu plan
```

こちらも5件作成され、適用後の差分はゼロでした。

さらに、取り込みも試すために、作成を行ったディレクトリでの操作を止め、同じ `main.tf` と空の state を用意した別のディレクトリで5件を取り込みました。以下の ID は説明用です。すでに管理中の state で続けて実行する手順ではありません。

```sh
tofu init
tofu import shumoku_topology.home map-home
tofu import shumoku_data_source.netbox source-netbox
tofu import shumoku_data_source.zabbix source-zabbix
tofu import shumoku_topology_source.netbox map-home/link-netbox
tofu import shumoku_topology_source.zabbix map-home/link-zabbix
tofu plan
```

取り込み直後の `tofu plan` でも差分はありませんでした。

## おわりに

自宅鯖を引っ越して「起動したあと、何を設定したっけ？」となったら、Compose ファイルの隣にある `main.tf` を開く。そこに NetBox から構成を取ってきて、Zabbix の監視値を重ねていたことまで書いてある。個人的にはこれが一番うれしいです。

[日本語の導入ガイド](https://github.com/shumoku-dev/terraform-provider-shumoku/blob/main/README.ja.md) と [リソース別の設定例](https://github.com/shumoku-dev/terraform-provider-shumoku/tree/v0.1.0/examples) も用意しています。すでに Shumoku を使っている方は、まずは登録済みの Zabbix を `data` で参照して、検証用の図を1枚増やすところから試してみてください。
