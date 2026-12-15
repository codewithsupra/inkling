import { useImmer } from "use-immer";
import type { NodeData, NodeType, Page } from "../utils/types";

export const usePageState = (initialState: Page) => {
  const [page, setPage] = useImmer<Page>(initialState);

  const addNode = (node: NodeData, index: number) => {
    setPage((draft) => {
      draft.nodes.splice(index, 0, node);
    });
  };

  const removeNodeByIndex = (index: number) => {
    setPage((draft) => {
      draft.nodes.splice(index, 1);
    });
  };

  const changeNodeValue = (index: number, value: string) => {
    setPage((draft) => {
      const node = draft.nodes[index];
      if (node) node.value = value;
    });
  };

  const changeNodeType = (index: number, type: NodeType) => {
    setPage((draft) => {
      const node = draft.nodes[index];
      if (node) node.type = type;
    });
  };

  const setNodes = (nodes: NodeData[]) => {
    setPage((draft) => {
      draft.nodes = nodes;
    });
  };

  const changePageTitle = (title: string) => {
    setPage((draft) => {
      draft.title = title;
    });
  };

  const changePageCover = (cover: string) => {
    setPage((draft) => {
      draft.cover = cover;
    });
  };

  return {
    page,
    nodes: page.nodes,
    title: page.title,
    cover: page.cover,
    addNode,
    removeNodeByIndex,
    changeNodeValue,
    changeNodeType,
    setNodes,
    changePageTitle,
    changePageCover,
  };
};
