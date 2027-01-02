---
title: "設計判断"
description: "Hozo の設計判断、その根拠、採用しなかった案、再検討の条件をたどれます。"
sidebar:
  order: 3
---

Hozo の挙動には、調査の経緯を知ると理由が分かるものがあります。リポジトリ内の設計判断の記録には、それぞれ根拠、採用しなかった案、再検討する条件が残っています。全記録の索引は [docs/decisions](https://github.com/iray-tno/hozo/tree/main/docs/decisions) にあります。

コードの書き方に特に関係するのは次の記録です。

- [002　Hozo が抽象化するものと、そのまま引き継ぐもの](https://github.com/iray-tno/hozo/blob/main/docs/decisions/002-what-hozo-abstracts.md)
- [003　Hozo がコンパイルする Tailwind バリアント](https://github.com/iray-tno/hozo/blob/main/docs/decisions/003-which-variants-hozo-compiles.md)
- [009　呼び出し側のクラスは通常時の外観より優先され、状態別の指定には譲る](https://github.com/iray-tno/hozo/blob/main/docs/decisions/009-a-callers-class-sits-between-rest-and-state.md)
- [010　React Native が読み込めるモジュールでは HTML 要素の代わりにプリミティブを使う](https://github.com/iray-tno/hozo/blob/main/docs/decisions/010-primitives-not-tags.md)

提案と技術仕様は [RFC](../rfcs/) を参照してください。最初の設計文書 [docs/proposal.md](https://github.com/iray-tno/hozo/blob/main/docs/proposal.md) は日本語で書かれています。
