-- Shared on_attach for all LSPs
local on_attach = function(_, bufnr)
  local keymap = vim.keymap.set
  local opts = { buffer = bufnr }

  keymap("n", "gd", vim.lsp.buf.definition, opts)
  keymap("n", "gr", vim.lsp.buf.references, opts)
  keymap("n", "K", vim.lsp.buf.hover, opts)
  keymap("n", "<leader>rn", vim.lsp.buf.rename, opts)
  keymap("n", "<leader>ca", vim.lsp.buf.code_action, opts)

  -- Format on save (skip shell scripts to preserve tabs)
  vim.api.nvim_create_autocmd("BufWritePre", {
    buffer = bufnr,
    callback = function()
      local ft = vim.bo.filetype
      if ft == "sh" or ft == "bash" then
        return
      end
      vim.lsp.buf.format({ async = false })
    end,
  })
end

vim.api.nvim_create_autocmd("LspAttach", {
  callback = function(args)
    on_attach(vim.lsp.get_client_by_id(args.data.client_id), args.buf)
  end,
})

-- Go: gopls (cmd, filetypes, root markers come from nvim-lspconfig's lsp/gopls.lua)
vim.lsp.config("gopls", {
  settings = {
    gopls = {
      usePlaceholders = true,
      analyses = {
        unusedparams = true,
        unreachable = true,
      },
    },
  },
})

vim.lsp.enable("gopls")
